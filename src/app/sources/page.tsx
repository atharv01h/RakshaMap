import { Database, ExternalLink } from "lucide-react";
import { executeSql } from "@/lib/db/client";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const res = await executeSql<{
    id: string;
    name: string;
    organization: string;
    source_type: string;
    base_url: string;
    license: string;
    usage_restrictions: string | null;
    reliability_score: number;
    update_frequency: string;
    last_verified_at: string | null;
  }>(`SELECT * FROM crime_sources WHERE is_active = 1 ORDER BY reliability_score DESC`);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Database className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            Verified Data Sources &amp; Licenses
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Every crime statistic, environmental indicator, and advisory displayed on RakshaMap preserves source organization, URL, license, and verification timestamp.
          </p>
        </div>

        <div className="grid gap-4">
          {res.rows.map((s) => (
            <Card key={s.id} className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">{s.name}</h2>
                  <p className="text-xs text-[var(--text-muted)]">{s.organization}</p>
                </div>
                <span className="rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-mono">
                  Reliability: {Math.round(s.reliability_score * 100)}%
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-3 text-xs pt-1">
                <div>
                  <span className="text-[var(--text-muted)]">License: </span>
                  <span className="font-medium">{s.license}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Update Cadence: </span>
                  <span className="font-medium capitalize">{s.update_frequency.replaceAll("_", " ")}</span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Last Verified: </span>
                  <span className="font-mono">{s.last_verified_at?.slice(0, 10) ?? "N/A"}</span>
                </div>
              </div>
              {s.usage_restrictions && (
                <p className="text-xs text-[var(--text-muted)]">{s.usage_restrictions}</p>
              )}
              <a
                href={s.base_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
              >
                {s.base_url} <ExternalLink className="h-3 w-3" />
              </a>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

