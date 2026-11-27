/**
 * @file Accessible safety classification badge pairing color, icon, pattern cue, and text label.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
} from "lucide-react";
import { RISK_BAND_META, type RiskBand } from "@/lib/risk/engine";
import { cn } from "@/lib/utils";

const BAND_STYLES: Record<RiskBand, string> = {
  green:
    "border-emerald-700/30 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/70 dark:text-emerald-200",
  yellow:
    "border-amber-600/40 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/70 dark:text-amber-200",
  orange:
    "border-orange-600/40 bg-orange-50 text-orange-950 dark:border-orange-500/40 dark:bg-orange-950/70 dark:text-orange-200",
  red: "border-red-700/40 bg-red-50 text-red-950 dark:border-red-500/40 dark:bg-red-950/70 dark:text-red-200",
  grey: "border-slate-400/50 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
};

function BandIcon({ band }: { band: RiskBand }) {
  if (band === "green") return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (band === "yellow") return <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (band === "orange") return <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (band === "red") return <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden="true" />;
  return <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
}

export function RiskBadge({
  band,
  compact = false,
  className,
}: {
  band: RiskBand;
  compact?: boolean;
  className?: string;
}) {
  const meta = RISK_BAND_META[band];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
        BAND_STYLES[band],
        className
      )}
      aria-label={`Safety classification: ${meta.label}`}
    >
      <BandIcon band={band} />
      <span className="font-mono text-[10px] opacity-80">[{meta.accessibleBadge}]</span>
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}

