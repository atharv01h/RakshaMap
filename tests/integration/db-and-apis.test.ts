import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { resetLocalSqliteForTests } from "@/lib/db/client";
import { seedDatabase } from "@/lib/db/seed";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getViewport } from "@/app/api/map/viewport/route";
import { GET as getInspect } from "@/app/api/locations/inspect/route";
import { GET as getStats } from "@/app/api/statistics/route";
import { POST as postRouteCompare } from "@/app/api/routes/compare/route";
import { POST as postReport } from "@/app/api/reports/route";
import { GET as getAdminOverview } from "@/app/api/admin/overview/route";
import { POST as postCronIngest } from "@/app/api/cron/ingest/route";

describe("Database Migrations, Seeding & API Integration", () => {
  beforeAll(async () => {
    process.env.LOCAL_SQLITE_PATH = ":memory:";
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.CLOUDFLARE_D1_DATABASE_ID;
    delete process.env.CLOUDFLARE_API_TOKEN;
    delete process.env.D1_GATEWAY_URL;
    resetLocalSqliteForTests();
    await seedDatabase();
  });

  afterAll(() => {
    resetLocalSqliteForTests();
  });

  it("reports healthy local SQLite database and seeded state stats", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.creator).toBe("Atharv Hatwar");
  });

  it("returns viewport states & spatial cells within India bounding box", async () => {
    const req = new NextRequest(
      "http://localhost/api/map/viewport?minLat=15&maxLat=23&minLng=72&maxLng=81&mode=womens_safety&zoom=6"
    );
    const res = await getViewport(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.states.length).toBeGreaterThan(0);
    expect(json.states.some((s: { code: string }) => s.code === "MH")).toBe(true);
  });

  it("inspects coordinates without extrapolating state data to street precision and returns street time-of-day guide", async () => {
    const req = new NextRequest(
      "http://localhost/api/locations/inspect?lat=19.076&lng=72.8777&precision=street&includeFacilities=false&vtBuildings=32&vtPois=11&vtRoadClass=primary"
    );
    const res = await getInspect(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.womensSafety.riskBand).toBe("grey");
    expect(json.cityLevelContext?.womensSafety?.verifiedIncidentsTotal).toBeGreaterThan(0);
    expect(json.stateLevelContext?.womensSafety.verifiedIncidentsTotal).toBeGreaterThan(0);
    expect(json.streetAdvisory.timeWindows).toHaveLength(4);
    expect(json.streetAdvisory.crowdLevel).toBe("busy_active");
    expect(json.sunTimes.sunsetIst).toMatch(/IST$/);
    expect(json.creatorSafetyMessage.author).toBe("Atharv Hatwar");
  });

  it("returns verified statistics and honest coverage counts", async () => {
    const req = new NextRequest("http://localhost/api/statistics?year=2022");
    const res = await getStats(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.coverage.total_states).toBe(36);
    expect(json.coverage.states_with_crime_data).toBe(36);
  });

  it("rejects out-of-India route requests and returns explicit geodesic fallback when ORS key is absent", async () => {
    const badReq = new NextRequest("http://localhost/api/routes/compare", {
      method: "POST",
      body: JSON.stringify({
        origin: [0, 0],
        destination: [77.2, 28.6],
      }),
    });
    expect((await postRouteCompare(badReq)).status).toBe(400);

    const okReq = new NextRequest("http://localhost/api/routes/compare", {
      method: "POST",
      body: JSON.stringify({
        origin: [77.209, 28.6139],
        destination: [75.7873, 26.9124],
        travelMode: "walking",
        safetyMode: "womens_safety",
      }),
    });
    const okRes = await postRouteCompare(okReq);
    expect(okRes.status).toBe(200);
    const json = await okRes.json();
    expect(json.routingAvailable).toBe(false);
    expect(json.provider).toBe("geodesic_fallback");
  });

  it("rejects PII in community reports and flags duplicate H3 submissions", async () => {
    const piiReq = new NextRequest("http://localhost/api/reports", {
      method: "POST",
      body: JSON.stringify({
        reportType: "harassment_concern",
        description: "Call me at 9876543210 or email test@example.com about this person",
        lat: 28.6139,
        lng: 77.209,
      }),
    });
    expect((await postReport(piiReq)).status).toBe(400);

    const firstReq = new NextRequest("http://localhost/api/reports", {
      method: "POST",
      body: JSON.stringify({
        reportType: "broken_streetlight",
        description: "Three consecutive streetlamps are non-functional near the metro exit.",
        lat: 28.6139,
        lng: 77.209,
      }),
    });
    const firstRes = await postReport(firstReq);
    expect(firstRes.status).toBe(201);
    const firstJson = await firstRes.json();
    expect(firstJson.duplicateDetected).toBe(false);

    const dupReq = new NextRequest("http://localhost/api/reports", {
      method: "POST",
      body: JSON.stringify({
        reportType: "broken_streetlight",
        description: "Streetlights still completely dark near the same metro exit.",
        lat: 28.6139,
        lng: 77.209,
      }),
    });
    const dupRes = await postReport(dupReq);
    expect(dupRes.status).toBe(201);
    const dupJson = await dupRes.json();
    expect(dupJson.duplicateDetected).toBe(true);
  });

  it("blocks unauthorized admin and cron endpoints", async () => {
    const adminRes = await getAdminOverview();
    expect(adminRes.status).toBe(401);

    const cronReq = new NextRequest("http://localhost/api/cron/ingest", { method: "POST" });
    const cronRes = await postCronIngest(cronReq);
    expect([401, 503]).toContain(cronRes.status);
  });
});

