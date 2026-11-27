"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, ExternalLink, Filter, MapPin } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";

interface StatRow {
  id: string;
  state_id: string;
  state_name: string;
  state_code: string;
  geographical_precision: string;
  reporting_year: number;
  safety_mode: string;
  crime_category: string;
  incident_count: number;
  rate_per_lakh: number | null;
  source_url: string;
  publication_date: string;
  confidence_level: number;
  source_name: string;
}

interface StatisticsResponse {
  statistics: StatRow[];
  coverage: {
    mapCoverage: string;
    total_states: number;
    states_with_crime_data: number;
    total_cities: number;
    total_districts: number;
  };
}

export default function StatisticsPage() {
  const [year, setYear] = useState<string>("2022");
  const [stateFilter, setStateFilter] = useState<string>("");

  const { data, isLoading } = useQuery<StatisticsResponse>({
    queryKey: ["statistics", year],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (year !== "all") params.set("year", year);
      const res = await fetch(`/api/statistics?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load statistics");
      return res.json();
    },
  });

  const rows = (data?.statistics ?? []).filter(
    (r) => !stateFilter || r.state_name.toLowerCase().includes(stateFilter.toLowerCase())
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <BarChart3 className="h-6 w-6 text-teal-700 dark:text-teal-400" />
              State &amp; City Safety Statistics
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Verified official statistics (NCRB Crime in India Table 3A.1). State-level aggregates are never extrapolated to individual streets.
            </p>
          </div>
          <Link
            href="/coverage"
            className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            View nationwide map vs crime-data coverage →
          </Link>
        </div>

        {data?.coverage && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Card>
              <p className="text-xs text-[var(--text-muted)]">States &amp; UTs Mapped</p>
              <p className="mt-1 text-2xl font-bold">{data.coverage.total_states} / 36</p>
            </Card>
            <Card>
              <p className="text-xs text-[var(--text-muted)]">States with Verified Crime Stats</p>
              <p className="mt-1 text-2xl font-bold">
                {data.coverage.states_with_crime_data} / {data.coverage.total_states}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-[var(--text-muted)]">Indexed Major Cities</p>
              <p className="mt-1 text-2xl font-bold">{data.coverage.total_cities}</p>
            </Card>
          </div>
        )}

        <Card className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Filter className="h-4 w-4 text-teal-700" />
            <span>Reporting Year:</span>
          </div>
          {["2022", "2021", "2020", "all"].map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setYear(y)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold min-h-[44px] cursor-pointer ${
                year === y
                  ? "bg-teal-700 text-white"
                  : "bg-[var(--surface-muted)] hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {y === "all" ? "All Years (2020–2022)" : y}
            </button>
          ))}
          <input
            type="search"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            placeholder="Filter by state name..."
            className="ml-auto h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          />
        </Card>

        <Card className="overflow-x-auto p-0">
          {isLoading ? (
            <div className="p-6 text-sm text-[var(--text-muted)]">Loading verified statistics...</div>
          ) : rows.length === 0 ? (
            <div className="p-6 text-sm text-[var(--text-muted)]">
              Insufficient verified data available for the selected filters.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[11px] uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">State / UT</th>
                  <th className="px-4 py-3">Year</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Precision</th>
                  <th className="px-4 py-3 text-right">Registered Cases</th>
                  <th className="px-4 py-3 text-right">Rate / Lakh</th>
                  <th className="px-4 py-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--surface-muted)]/50">
                    <td className="px-4 py-3 font-semibold">
                      <Link
                        href={`/?lat=${encodeURIComponent("")}`}
                        onClick={(e) => {
                          e.preventDefault();
                          window.location.href = `/location?stateId=${r.state_id}`;
                        }}
                        className="inline-flex items-center gap-1 text-teal-700 hover:underline dark:text-teal-400"
                      >
                        <MapPin className="h-3 w-3" />
                        {r.state_name} ({r.state_code})
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono">{r.reporting_year}</td>
                    <td className="px-4 py-3">{r.crime_category}</td>
                    <td className="px-4 py-3 capitalize">{r.geographical_precision}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {r.incident_count.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {r.rate_per_lakh !== null ? r.rate_per_lakh.toFixed(1) : "N/A"}
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={r.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-teal-700 hover:underline dark:text-teal-400"
                      >
                        NCRB <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

