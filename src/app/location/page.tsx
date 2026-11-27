"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowLeft, ExternalLink, MapPin } from "lucide-react";
import { INDIA_STATES_AND_UTS } from "@/lib/geo/india-states";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";
import { RiskBadge } from "@/components/safety/RiskBadge";
import type { InspectLocationResponse } from "@/components/map/LocationSafetySheet";

function LocationDetailContent() {
  const sp = useSearchParams();
  const stateId = sp.get("stateId");
  const matchedState = stateId ? INDIA_STATES_AND_UTS.find((s) => s.id === stateId) : null;
  const lat = Number(sp.get("lat") || matchedState?.centroidLat || 28.6139);
  const lng = Number(sp.get("lng") || matchedState?.centroidLng || 77.209);

  const { data, isLoading, error } = useQuery<InspectLocationResponse>({
    queryKey: ["location-inspect", lat.toFixed(4), lng.toFixed(4)],
    queryFn: async () => {
      const precision = matchedState ? "&precision=state" : "";
      const res = await fetch(`/api/locations/inspect?lat=${lat}&lng=${lng}${precision}`);
      if (!res.ok) throw new Error("Unable to load location safety report");
      return res.json();
    },
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <Link
        href={`/?lat=${lat}&lng=${lng}&z=12`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Interactive Map
      </Link>

      {isLoading && <Card>Loading verified location safety analysis...</Card>}
      {error && <Card className="border-red-500/40 text-red-700">Failed to load location details.</Card>}

      {data && (
        <>
          <Card className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-teal-700" />
                  {matchedState ? matchedState.name : data.location.displayName}
                </h1>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Coordinates: {data.coordinates.lat.toFixed(5)}, {data.coordinates.lng.toFixed(5)}
                  {data.location.state ? ` • ${data.location.state.name}` : ""}
                </p>
              </div>
              <RiskBadge band={data.streetAdvisory.environmentalBand} />
            </div>
            <p className="text-sm font-semibold">{data.streetAdvisory.overallSummary}</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 pt-1">
              {data.streetAdvisory.timeWindows.map((w) => (
                <div key={w.id} className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs">
                  <p className="font-bold">{w.label} ({w.hours})</p>
                  <p className="mt-1 font-semibold" style={{ color: w.colorHex }}>{w.badgeText}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">{w.reason}</p>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">{data.streetAdvisory.transparencyNote}</p>
          </Card>

          {data.localNews && data.localNews.items.length > 0 && (
            <Card className="space-y-2">
              <h2 className="text-sm font-bold">Recent Local Safety News ({data.localNews.queryLabel})</h2>
              <ul className="space-y-1.5 text-xs">
                {data.localNews.items.map((n) => (
                  <li key={n.link}>
                    <a href={n.link} target="_blank" rel="noopener noreferrer" className="text-teal-700 hover:underline dark:text-teal-400">
                      {n.title} ({n.publisher}, {n.publishedAt})
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {data.stateLevelContext && (
            <Card className="border-amber-500/40 space-y-2">
              <h2 className="text-sm font-bold">State-Level Official Context (Separate from Street Level)</h2>
              <p className="text-xs text-[var(--text-muted)]">{data.stateLevelContext.note}</p>
              <RiskBadge band={data.stateLevelContext.womensSafety.riskBand} />
              <p className="text-xs">{data.stateLevelContext.womensSafety.explanation}</p>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="space-y-2">
              <h2 className="text-sm font-bold">General Public Safety Mode</h2>
              <RiskBadge band={data.generalSafety.riskBand} />
              <p className="text-xs text-[var(--text-muted)]">{data.generalSafety.explanation}</p>
            </Card>
            <Card className="space-y-2">
              <h2 className="text-sm font-bold">Sources &amp; Data Freshness</h2>
              {data.womensSafety.sources.length === 0 && !data.stateLevelContext ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Insufficient verified data available for this location.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {(data.womensSafety.sources.length > 0
                    ? data.womensSafety.sources
                    : data.stateLevelContext?.womensSafety.sources ?? []
                  ).map((s) => (
                    <li key={s.url}>
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-teal-700 hover:underline dark:text-teal-400"
                      >
                        {s.name} ({s.publicationDate}) <ExternalLink className="h-3 w-3" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export default function LocationPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-8 text-sm">Loading location safety details...</div>}>
        <LocationDetailContent />
      </Suspense>
    </AppShell>
  );
}

