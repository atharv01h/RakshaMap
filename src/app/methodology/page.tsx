import { BookOpen } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";
import { RiskBadge } from "@/components/safety/RiskBadge";
import { DEFAULT_SCORING_CONFIG, type RiskBand } from "@/lib/risk/engine";

export default function MethodologyPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            Transparent Safety Methodology
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Scoring Model <code className="font-mono">{DEFAULT_SCORING_CONFIG.version}</code> — Explainable statistical aggregation with zero black-box AI and zero fabricated numbers.
          </p>
        </div>

        <Card className="space-y-3 text-sm leading-relaxed">
          <h2 className="text-base font-bold">1. Core Principles</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-muted)]">
            <li>
              <strong>No &ldquo;completely safe&rdquo; claims:</strong> Every location carries contextual risk. Lower documented risk simply reflects verified historical rates relative to reference thresholds.
            </li>
            <li>
              <strong>Missing data is never Green:</strong> When no verified records exist at the requested precision (for example, street level when only state totals exist), RakshaMap returns Grey (<em>&ldquo;Insufficient reliable data&rdquo;</em>).
            </li>
            <li>
              <strong>Documented Risk ≠ Data Confidence:</strong> Documented risk index reflects incident rate/frequency, severity weight, and recency (exponential decay half-life {DEFAULT_SCORING_CONFIG.recencyHalfLifeYears} years). Data confidence tracks source reliability, precision, and multi-year coverage independently.
            </li>
            <li>
              <strong>Not a crime probability:</strong> Scores summarize past reported records and must never be interpreted as a personal probability of experiencing harm.
            </li>
          </ul>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">2. Classification Bands</h2>
          <div className="grid gap-2">
            {(["green", "yellow", "orange", "red", "grey"] as RiskBand[]).map((b) => (
              <div key={b} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-muted)] p-3 text-xs">
                <RiskBadge band={b} />
                <span className="font-mono text-[var(--text-muted)]">
                  {b === "green"
                    ? `Index ≤ ${DEFAULT_SCORING_CONFIG.bandThresholds.greenMax}`
                    : b === "yellow"
                      ? `Index ${DEFAULT_SCORING_CONFIG.bandThresholds.greenMax + 1}–${DEFAULT_SCORING_CONFIG.bandThresholds.yellowMax}`
                      : b === "orange"
                        ? `Index ${DEFAULT_SCORING_CONFIG.bandThresholds.yellowMax + 1}–${DEFAULT_SCORING_CONFIG.bandThresholds.orangeMax}`
                        : b === "red"
                          ? `Index > ${DEFAULT_SCORING_CONFIG.bandThresholds.orangeMax}`
                          : `Confidence < ${Math.round(DEFAULT_SCORING_CONFIG.minConfidenceForClassification * 100)}% or 0 records`}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-3 text-sm leading-relaxed">
          <h2 className="text-base font-bold">3. Known Limitations &amp; Corrections</h2>
          <p className="text-[var(--text-muted)]">
            Official police statistics (such as NCRB) depend on FIR registration rates and vary widely due to reporting access, underreporting of gender-based offenses, and administrative boundaries. Higher registered counts can reflect stronger reporting awareness rather than higher true incidence. To request a correction or flag an error, use the{" "}
            <a href="/report" className="text-teal-700 underline dark:text-teal-400">
              Community Reporting &amp; Correction form
            </a>.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}

