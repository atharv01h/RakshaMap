import { FileText } from "lucide-react";
import { CREATOR_CONFIG } from "@/config/creator";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";

export default function TermsPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileText className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          Terms of Use &amp; Disclaimers
        </h1>
        <Card className="space-y-4 text-sm leading-relaxed text-[var(--text-muted)]">
          <p>
            <strong>Informational Awareness Only:</strong> RakshaMap presents historical, publicly released crime statistics and environmental infrastructure indicators for general situational awareness. It does not guarantee personal safety, predict future incidents, or replace official law enforcement guidance.
          </p>
          <p>
            <strong>Emergency Services:</strong> In any active emergency in India, immediately dial <strong>112</strong> (National Emergency), <strong>1091 / 181</strong> (Women Helpline), or <strong>108</strong> (Medical).
          </p>
          <p>
            <strong>Open-Source Attribution:</strong> {CREATOR_CONFIG.copyrightNotice} Map tiles by OpenFreeMap / OpenStreetMap (ODbL 1.0).
          </p>
        </Card>
      </div>
    </AppShell>
  );
}

