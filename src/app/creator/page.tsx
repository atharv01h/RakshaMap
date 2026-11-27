import { ExternalLink, UserCheck } from "lucide-react";
import { CREATOR_CONFIG } from "@/config/creator";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";

export default function CreatorPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <Card className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white">
              <UserCheck className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-2xl font-bold">{CREATOR_CONFIG.name}</h1>
              <p className="text-sm text-[var(--text-muted)]">{CREATOR_CONFIG.role}</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed">{CREATOR_CONFIG.mission}</p>

          <div className="rounded-xl border border-teal-600/30 bg-teal-50/70 dark:bg-teal-950/30 p-4 space-y-1.5">
            <p className="text-xs font-bold text-teal-800 dark:text-teal-300">
              {CREATOR_CONFIG.safetyMessageTitle}
            </p>
            <p className="text-sm italic leading-relaxed">
              &ldquo;{CREATOR_CONFIG.safetyMessage}&rdquo;
            </p>
            <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
              — {CREATOR_CONFIG.name}
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface-muted)] p-4 text-xs space-y-2">
            <p className="font-semibold">{CREATOR_CONFIG.attributionText}</p>
            <p>{CREATOR_CONFIG.copyrightNotice}</p>
            <a
              href={CREATOR_CONFIG.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              {CREATOR_CONFIG.githubUrl} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

