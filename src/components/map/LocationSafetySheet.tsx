/**
 * @file Women-first, easy-to-read collapsible bottom sheet & desktop side panel.
 * Displays Street Environmental Readiness + Time-of-Day Safety Windows alongside verified
 * City & State NCRB statistics and Safety Message by Atharv Hatwar.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Hospital,
  Info,
  Lightbulb,
  MapPin,
  Moon,
  Newspaper,
  Shield,
  ShieldCheck,
  Siren,
  Sun,
  Users,
  X,
} from "lucide-react";
import { CREATOR_CONFIG } from "@/config/creator";
import type { EnvironmentalSummary } from "@/lib/geo/overpass";
import type { LocalSafetyNewsResult } from "@/lib/ingestion/adapters/news-rss";
import type { RiskAssessmentOutput, SafetyMode } from "@/lib/risk/engine";
import type { StreetSafetyAdvisory, TimeWindowId } from "@/lib/risk/street-advisory";
import { cn } from "@/lib/utils";
import { RiskBadge } from "@/components/safety/RiskBadge";
import { Button } from "@/components/ui/primitives";

export interface InspectLocationResponse {
  coordinates: { lat: number; lng: number };
  location: {
    displayName: string;
    streetOrLocality: string | null;
    city: string | null;
    district: string | null;
    state: { id: string; name: string; code: string } | null;
    pinCode: string | null;
  };
  activeMode: SafetyMode;
  requestedPrecision: string;
  sunTimes?: { sunriseIst: string; sunsetIst: string };
  streetAdvisory: StreetSafetyAdvisory;
  localNews?: LocalSafetyNewsResult;
  districtContext?: {
    districtName: string;
    stateName: string;
    reportingYear: number;
    sourceUrl: string;
    sexualHarassment: number;
    stalking: number;
    assaultOnWomen: number;
    publicTransportHarassment: number;
    theft: number;
    robbery: number;
    totalIpc: number;
  } | null;
  womensSafety: RiskAssessmentOutput;
  cityLevelContext: {
    cityName: string;
    womensSafety: RiskAssessmentOutput | null;
    generalSafety: RiskAssessmentOutput | null;
  } | null;
  stateLevelContext: {
    note: string;
    womensSafety: RiskAssessmentOutput;
    generalSafety: RiskAssessmentOutput | null;
  } | null;
  generalSafety: RiskAssessmentOutput;
  environmental: EnvironmentalSummary | null;
  advisories: Array<{
    id: string;
    title: string;
    issuing_authority: string;
    source_url: string;
    summary: string;
  }>;
  creatorSafetyMessage?: {
    title: string;
    message: string;
    author: string;
    githubUrl: string;
  };
}

export function getActiveTimeWindowId(filter: "now" | TimeWindowId): TimeWindowId {
  if (filter !== "now") return filter;
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 18) return "day";
  if (hour >= 18 && hour < 21) return "evening";
  if (hour >= 21) return "night";
  return "late_night";
}

export function LocationSafetySheet({
  data,
  loading,
  error,
  activeMode,
  timeFilter = "now",
  onClose,
}: {
  data: InspectLocationResponse | null;
  loading: boolean;
  error: string | null;
  activeMode: SafetyMode;
  timeFilter?: "now" | TimeWindowId;
  onClose: () => void;
}) {
  const [expanded, setExpanded] = useState(true);

  if (!loading && !data && !error) return null;

  const activeTimeId = getActiveTimeWindowId(timeFilter);
  const regionalAssessment =
    data &&
    (activeMode === "womens_safety"
      ? data.cityLevelContext?.womensSafety ?? data.stateLevelContext?.womensSafety ?? data.womensSafety
      : data.cityLevelContext?.generalSafety ?? data.stateLevelContext?.generalSafety ?? data.generalSafety);

  return (
    <aside
      aria-label="Selected location safety analysis"
      className={cn(
        "fixed z-30 bg-[var(--surface)]/95 backdrop-blur border border-[var(--border)] shadow-2xl transition-all",
        "inset-x-0 bottom-[56px] md:bottom-4 md:left-4 md:right-auto md:w-[440px] rounded-t-2xl md:rounded-2xl",
        expanded ? "max-h-[75dvh] md:max-h-[calc(100dvh-7rem)]" : "max-h-[120px]"
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex flex-1 items-center gap-2 text-left min-h-[44px] cursor-pointer"
          aria-expanded={expanded}
        >
          <MapPin className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">
              {loading
                ? "Checking street lighting, time safety & NCRB data..."
                : data?.streetAdvisory?.streetTitle || data?.location.displayName || "Selected Location"}
            </p>
            {data?.location.state && (
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {[data.location.city, data.location.district, data.location.state.name, data.location.pinCode]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            )}
          </div>
          {expanded ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronUp className="h-4 w-4 shrink-0" />}
        </button>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close location panel">
          <X className="h-4 w-4" />
        </Button>
      </div>

      {expanded && (
        <div className="overflow-y-auto p-4 space-y-4 max-h-[calc(75dvh-64px)] md:max-h-[calc(100dvh-11rem)] text-xs">
          {loading && (
            <div className="space-y-3 animate-pulse">
              <div className="h-6 w-2/3 rounded bg-[var(--surface-muted)]" />
              <div className="h-24 w-full rounded-xl bg-[var(--surface-muted)]" />
              <div className="h-16 w-full rounded-xl bg-[var(--surface-muted)]" />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-50 p-3 text-red-900 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {data && (
            <>
              {/* 1. Plain-Language Street & Time-of-Day Guide (Easy for Users & Women) */}
              <div className="rounded-2xl border border-teal-600/30 bg-teal-50/70 p-3.5 dark:bg-teal-950/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-teal-900 dark:text-teal-200">
                    <Clock className="h-4 w-4" />
                    Street Readiness &amp; Safe Hours
                  </span>
                  <RiskBadge band={data.streetAdvisory.environmentalBand} compact />
                </div>

                <p className="font-semibold text-[13px] leading-snug text-[var(--text)]">
                  {data.streetAdvisory.overallSummary}
                </p>

                {/* Crowd / Eyes on the Street Activity Box */}
                <div className="rounded-xl bg-[var(--surface)] p-2.5 border border-[var(--border)] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                      <Users className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                      {data.streetAdvisory.crowdLabel}
                    </span>
                    {data.sunTimes && (
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        Sunset {data.sunTimes.sunsetIst}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {data.streetAdvisory.crowdSummary}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[var(--surface)] p-2.5 border border-[var(--border)]">
                    <p className="flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      <Sun className="h-3 w-3" /> Daytime (06–18h)
                    </p>
                    <p className="mt-0.5 font-bold text-[11px]">
                      {data.streetAdvisory.isSafeDaytimeSummary}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface)] p-2.5 border border-[var(--border)]">
                    <p className="flex items-center gap-1 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                      <Moon className="h-3 w-3" /> Night (21–05h)
                    </p>
                    <p className="mt-0.5 font-bold text-[11px]">
                      {data.streetAdvisory.isSafeNightSummary}
                    </p>
                  </div>
                </div>

                {/* 4 Time-of-Day Windows */}
                <div className="space-y-1.5">
                  {data.streetAdvisory.timeWindows.map((win) => {
                    const isSelected = win.id === activeTimeId;
                    return (
                      <div
                        key={win.id}
                        className={cn(
                          "rounded-xl border p-2.5 bg-[var(--surface)]",
                          isSelected
                            ? "border-teal-600 ring-1 ring-teal-600/40"
                            : "border-[var(--border)]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">
                            {win.label} ({win.hours}){isSelected ? " • Active" : ""}
                          </span>
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: win.colorHex }}
                          >
                            {win.badgeText}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--text-muted)]">{win.reason}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Practical Women's Safety Checklist */}
                <div className="space-y-1 pt-1">
                  <p className="text-[11px] font-bold text-teal-900 dark:text-teal-200">
                    Tips for Women &amp; Travellers on This Stretch:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-[var(--text-muted)]">
                    {data.streetAdvisory.womenSafetyTips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>

                <p className="text-[10px] leading-relaxed text-[var(--text-muted)] border-t border-teal-600/20 pt-2">
                  {data.streetAdvisory.transparencyNote}
                </p>
              </div>

              {/* 2. Verified City / State Official Crime Context (NCRB) */}
              {regionalAssessment && (
                <div className="rounded-xl border border-[var(--border)] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                      Verified Official NCRB Crime Context
                    </span>
                    <RiskBadge band={regionalAssessment.riskBand} compact />
                  </div>
                  <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                    {regionalAssessment.explanation}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-[var(--surface-muted)] p-2">
                      <p className="text-[10px] text-[var(--text-muted)]">Precision</p>
                      <p className="font-bold capitalize">{regionalAssessment.geographicalPrecision}</p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-muted)] p-2">
                      <p className="text-[10px] text-[var(--text-muted)]">Verified Cases</p>
                      <p className="font-bold">
                        {regionalAssessment.verifiedIncidentsTotal > 0
                          ? regionalAssessment.verifiedIncidentsTotal.toLocaleString("en-IN")
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-muted)] p-2">
                      <p className="text-[10px] text-[var(--text-muted)]">Period</p>
                      <p className="font-bold">{regionalAssessment.reportingPeriod}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* 2.5 Historical District Crime Breakdown (802 Districts NCRB) */}
              {data.districtContext && (
                <div className="rounded-xl border border-[var(--border)] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      {data.districtContext.districtName} District Breakdown (NCRB {data.districtContext.reportingYear})
                    </span>
                    <a
                      href={data.districtContext.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-teal-700 underline dark:text-teal-400"
                    >
                      Source CSV
                    </a>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="rounded-lg bg-[var(--surface-muted)] p-1.5">
                      <p className="font-bold">{data.districtContext.stalking}</p>
                      <p className="text-[9px] text-[var(--text-muted)]">Stalking</p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-muted)] p-1.5">
                      <p className="font-bold">{data.districtContext.sexualHarassment}</p>
                      <p className="text-[9px] text-[var(--text-muted)]">Harassment</p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-muted)] p-1.5">
                      <p className="font-bold">{data.districtContext.assaultOnWomen}</p>
                      <p className="text-[9px] text-[var(--text-muted)]">Modesty Assault</p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-muted)] p-1.5">
                      <p className="font-bold">{data.districtContext.publicTransportHarassment}</p>
                      <p className="text-[9px] text-[var(--text-muted)]">Public Transit</p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-muted)] p-1.5">
                      <p className="font-bold">{data.districtContext.theft}</p>
                      <p className="text-[9px] text-[var(--text-muted)]">Theft</p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface-muted)] p-1.5">
                      <p className="font-bold">{data.districtContext.robbery}</p>
                      <p className="text-[9px] text-[var(--text-muted)]">Robbery</p>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Nearby Police Stations, Hospitals & Lighting Signals */}
              {data.environmental && (
                <div className="rounded-xl border border-[var(--border)] p-3 space-y-2">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                    Observed Road &amp; Emergency Signals (OpenStreetMap)
                  </span>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                    {data.streetAdvisory.signalsObserved.map((sig, i) => (
                      <li key={i}>{sig}</li>
                    ))}
                  </ul>
                  {data.environmental.available && (
                    <div className="space-y-1.5 pt-1">
                      {data.environmental.facilities
                        .filter((f) => f.kind === "police" || f.kind === "hospital")
                        .slice(0, 4)
                        .map((f) => (
                          <div
                            key={f.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1.5"
                          >
                            <span className="flex items-center gap-1.5 truncate font-medium">
                              {f.kind === "police" ? (
                                <Siren className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                              ) : (
                                <Hospital className="h-3.5 w-3.5 text-red-600 shrink-0" />
                              )}
                              <span className="truncate">{f.name}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                              {(f.distanceMeters / 1000).toFixed(2)} km
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {/* 3.5 Live Credible Local Safety News */}
              {data.localNews && data.localNews.items.length > 0 && (
                <div className="rounded-xl border border-[var(--border)] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Newspaper className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                      Recent Local Safety News ({data.localNews.queryLabel})
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">Live RSS</span>
                  </div>
                  <ul className="space-y-1.5">
                    {data.localNews.items.slice(0, 4).map((item) => (
                      <li key={item.link} className="rounded-lg bg-[var(--surface-muted)] p-2">
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-[11px] hover:underline text-teal-800 dark:text-teal-300 flex items-start justify-between gap-2"
                        >
                          <span>{item.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 mt-0.5" />
                        </a>
                        <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                          {item.publisher} • {item.publishedAt}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[10px] text-[var(--text-muted)]">{data.localNews.sourceNote}</p>
                </div>
              )}

              {/* 4. Highlighted Safety Message by Atharv Hatwar */}
              <div className="rounded-xl border border-teal-700/30 bg-gradient-to-br from-teal-950/5 to-slate-900/5 dark:from-teal-900/30 dark:to-slate-900 p-3 space-y-1.5">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-teal-800 dark:text-teal-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  {CREATOR_CONFIG.safetyMessageTitle}
                </p>
                <p className="text-[11px] italic leading-relaxed text-[var(--text)]">
                  &ldquo;{CREATOR_CONFIG.safetyMessage}&rdquo;
                </p>
                <div className="flex items-center justify-between pt-1 text-[10px]">
                  <span className="font-bold text-teal-800 dark:text-teal-300">
                    — {CREATOR_CONFIG.name}
                  </span>
                  <a
                    href={CREATOR_CONFIG.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-teal-700 underline dark:text-teal-400"
                  >
                    @{CREATOR_CONFIG.githubUsername} <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </div>

              {data.stateLevelContext && (
                <div className="flex items-start gap-2 rounded-xl bg-[var(--surface-muted)] p-2.5 text-[11px] text-[var(--text-muted)]">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{data.stateLevelContext.note}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={`/location?lat=${data.coordinates.lat}&lng=${data.coordinates.lng}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 min-h-[44px]"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Full Safety Report
                </Link>
                <Link
                  href={`/report?lat=${data.coordinates.lat}&lng=${data.coordinates.lng}`}
                  className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-muted)] min-h-[44px]"
                >
                  Report Street Issue
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
