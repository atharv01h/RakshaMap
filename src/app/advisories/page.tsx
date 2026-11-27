import { ExternalLink, Megaphone } from "lucide-react";
import { executeSql } from "@/lib/db/client";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function AdvisoriesPage() {
  const res = await executeSql<{
    id: string;
    title: string;
    issuing_authority: string;
    source_url: string;
    category: string;
    severity: string;
    summary: string;
    published_at: string;
  }>(`SELECT * FROM official_advisories WHERE is_active = 1 ORDER BY published_at DESC`);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            Official Safety Advisories &amp; Helplines
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Verified public-safety notices and official emergency helpline guidance across India.
          </p>
        </div>

        <div className="grid gap-4">
          {res.rows.map((adv) => (
            <Card key={adv.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">{adv.title}</h2>
                <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-semibold uppercase">
                  {adv.severity}
                </span>
              </div>
              <p className="text-sm text-[var(--text-muted)]">{adv.summary}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                <span className="text-[var(--text-muted)]">Issued by: {adv.issuing_authority}</span>
                <a
                  href={adv.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  Official Portal <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

