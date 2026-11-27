import { describe, expect, it } from "vitest";
import { parseCrimeStatsCsv } from "@/lib/ingestion/adapters/ncrb-csv";
import {
  hashPasswordScrypt,
  signAdminSession,
  verifyAdminSession,
  verifyPasswordScrypt,
} from "@/lib/security/crypto";
import { checkRateLimit } from "@/lib/quota/guard";

describe("Ingestion & Security Validation", () => {
  it("validates NCRB CSV rows and rejects fabricated/unknown state names", () => {
    const csv = [
      "state_name,reporting_year,safety_mode,crime_category,incident_count,rate_per_lakh,source_url,publication_date",
      "Maharashtra,2022,womens_safety,Stalking,1200,2.1,https://ncrb.gov.in,2023-12-03",
      "Atlantis,2022,womens_safety,Stalking,50,1.0,https://ncrb.gov.in,2023-12-03",
      "Kerala,2022,general_public_safety,Theft,-5,0,https://ncrb.gov.in,2023-12-03",
    ].join("\n");

    const res = parseCrimeStatsCsv(csv);
    expect(res.valid).toHaveLength(1);
    expect(res.valid[0]?.stateId).toBe("in-mh");
    expect(res.rejectedCount).toBe(2);
  });

  it("verifies scrypt password hashes and signed HMAC admin sessions", () => {
    const hash = hashPasswordScrypt("StrongPass#2026");
    expect(verifyPasswordScrypt("StrongPass#2026", hash)).toBe(true);
    expect(verifyPasswordScrypt("WrongPass", hash)).toBe(false);

    const secret = "test-secret-minimum-32-characters-long";
    const token = signAdminSession(
      { sub: "admin-1", email: "admin@example.com", role: "super_admin", exp: Date.now() + 60_000 },
      secret
    );
    const verified = verifyAdminSession(token, secret);
    expect(verified?.email).toBe("admin@example.com");
    expect(verifyAdminSession(`${token}tampered`, secret)).toBeNull();
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(false);
  });
});

