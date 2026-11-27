import { ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/primitives";

export default function PrivacyPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          Privacy Policy
        </h1>
        <Card className="space-y-4 text-sm leading-relaxed text-[var(--text-muted)]">
          <p>
            <strong>Minimal Data Collection:</strong> RakshaMap does not require user accounts, tracking cookies, or advertising SDKs. Language, theme, and optional trusted emergency contacts are stored strictly inside your own browser&apos;s local storage.
          </p>
          <p>
            <strong>Location Privacy:</strong> Your device GPS coordinates are requested only when you tap &ldquo;Current Location&rdquo;, &ldquo;Find Nearby Facilities&rdquo;, or &ldquo;Get GPS&rdquo;. RakshaMap does not permanently store your precise location or journey history.
          </p>
          <p>
            <strong>Community Submissions &amp; Victim Privacy:</strong> Community observations disallow personally identifying details (phone numbers, email addresses, victim identities, or public accusations against individuals). Submitted reports store only an irreversible one-way salted hash for abuse rate-limiting.
          </p>
          <p>
            <strong>Applicable Indian Standards:</strong> Designed in alignment with the data minimization and purpose-limitation principles of India&apos;s Digital Personal Data Protection (DPDP) Act, 2023.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}

