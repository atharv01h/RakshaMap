import Link from "next/link";
import { Shield } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { CREATOR_CONFIG } from "@/config/creator";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";

export default function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white">
            <Shield className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">{APP_CONFIG.fullTitle}</h1>
            <p className="text-sm text-[var(--text-muted)]">Version {APP_CONFIG.version} • Open-Source Public Safety Platform</p>
          </div>
        </div>

        <Card className="space-y-3 text-sm leading-relaxed">
          <h2 className="text-base font-bold">Project Mission</h2>
          <p>{CREATOR_CONFIG.mission}</p>
          <p className="text-[var(--text-muted)]">
            RakshaMap operates entirely on free-tier infrastructure and open-source geospatial software (Next.js, MapLibre GL JS, OpenFreeMap, OpenStreetMap, Cloudflare D1, Turf.js, and H3-js) without paid tracking, paid map APIs, or fabricated data.
          </p>
        </Card>

        <Card className="space-y-2 text-sm">
          <h2 className="text-base font-bold">Creator &amp; Attribution</h2>
          <p className="font-semibold">{CREATOR_CONFIG.attributionText}</p>
          <p className="text-xs text-[var(--text-muted)]">
            {CREATOR_CONFIG.role}: {CREATOR_CONFIG.name}
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-xs">
            <a
              href={CREATOR_CONFIG.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-teal-700 underline dark:text-teal-400"
            >
              GitHub Profile ({CREATOR_CONFIG.githubUrl})
            </a>
            <Link href="/creator" className="font-semibold text-teal-700 underline dark:text-teal-400">
              Dedicated Creator Page →
            </Link>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

