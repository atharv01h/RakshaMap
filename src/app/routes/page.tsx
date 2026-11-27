"use client";

import { useState } from "react";
import { Bike, Car, Footprints, Route, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card } from "@/components/ui/primitives";
import { RiskBadge } from "@/components/safety/RiskBadge";
import type { GeocodeCandidate } from "@/lib/geo/geocoder";
import type { RouteComparisonResponse, TravelMode } from "@/lib/geo/routing";
import { useAppStore } from "@/store/useAppStore";

export default function RoutesPage() {
  const safetyMode = useAppStore((s) => s.safetyMode);
  const [travelMode, setTravelMode] = useState<TravelMode>("walking");

  const [originQuery, setOriginQuery] = useState("New Delhi / Delhi");
  const [destQuery, setDestQuery] = useState("Jaipur");
  const [originCoords, setOriginCoords] = useState<[number, number]>([77.209, 28.6139]);
  const [destCoords, setDestCoords] = useState<[number, number]>([75.7873, 26.9124]);
  const [originHits, setOriginHits] = useState<GeocodeCandidate[]>([]);
  const [destHits, setDestHits] = useState<GeocodeCandidate[]>([]);

  const [result, setResult] = useState<RouteComparisonResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchPlace = async (q: string, setter: (r: GeocodeCandidate[]) => void) => {
    if (q.trim().length < 2) return;
    const res = await fetch(`/api/locations/search?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = (await res.json()) as { results: GeocodeCandidate[] };
      setter(data.results);
    }
  };

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/routes/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: originCoords,
          destination: destCoords,
          travelMode,
          safetyMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Route comparison failed");
      setResult(json as RouteComparisonResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Route planning unavailable");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Route className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            Route Safety Comparison
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Compare estimated distance, travel time, and documented historical risk context along routes. RakshaMap never claims to compute a guaranteed safest route.
          </p>
        </div>

        <Card>
          <form onSubmit={handleCompare} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5 relative">
                <label className="text-xs font-semibold">Origin (India)</label>
                <div className="flex gap-1.5">
                  <input
                    value={originQuery}
                    onChange={(e) => setOriginQuery(e.target.value)}
                    className="h-11 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => searchPlace(originQuery, setOriginHits)}
                    aria-label="Search origin"
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
                {originHits.length > 0 && (
                  <ul className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-xs shadow">
                    {originHits.slice(0, 4).map((h) => (
                      <li key={h.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setOriginQuery(h.label);
                            setOriginCoords([h.lng, h.lat]);
                            setOriginHits([]);
                          }}
                          className="w-full rounded-lg px-2 py-2 text-left hover:bg-[var(--surface-muted)] min-h-[40px]"
                        >
                          {h.label} — <span className="text-[var(--text-muted)]">{h.sublabel}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-1.5 relative">
                <label className="text-xs font-semibold">Destination (India)</label>
                <div className="flex gap-1.5">
                  <input
                    value={destQuery}
                    onChange={(e) => setDestQuery(e.target.value)}
                    className="h-11 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => searchPlace(destQuery, setDestHits)}
                    aria-label="Search destination"
                  >
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
                {destHits.length > 0 && (
                  <ul className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-xs shadow">
                    {destHits.slice(0, 4).map((h) => (
                      <li key={h.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setDestQuery(h.label);
                            setDestCoords([h.lng, h.lat]);
                            setDestHits([]);
                          }}
                          className="w-full rounded-lg px-2 py-2 text-left hover:bg-[var(--surface-muted)] min-h-[40px]"
                        >
                          {h.label} — <span className="text-[var(--text-muted)]">{h.sublabel}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "walking", label: "Walking", icon: Footprints },
                  { id: "cycling", label: "Cycling", icon: Bike },
                  { id: "driving", label: "Driving", icon: Car },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTravelMode(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold min-h-[44px] cursor-pointer ${
                      travelMode === m.id
                        ? "bg-teal-700 text-white"
                        : "border border-[var(--border)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {m.label}
                  </button>
                );
              })}

              <Button type="submit" disabled={loading} className="ml-auto">
                {loading ? "Evaluating routes..." : "Compare Routes"}
              </Button>
            </div>
          </form>
        </Card>

        {error && <Card className="border-red-500/40 text-sm text-red-700">{error}</Card>}

        {result && (
          <div className="space-y-4">
            <Card className="border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 text-xs">
              <strong>Routing Notice ({result.provider}):</strong> {result.disclaimer}
            </Card>

            <div className="grid gap-4">
              {result.routes.map((route) => (
                <Card key={route.id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold">{route.label}</h2>
                    <RiskBadge band={route.dominantRiskBand} />
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs font-mono">
                    <span>Distance: {(route.distanceMeters / 1000).toFixed(1)} km</span>
                    <span>Est. Time: {Math.round(route.durationSeconds / 60)} min</span>
                    <span>Data Confidence: {route.dataConfidencePct}%</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{route.safetySummary}</p>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

