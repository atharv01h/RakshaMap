import Link from "next/link";
import { WifiOff } from "lucide-react";
import { CREATOR_CONFIG } from "@/config/creator";
import { Card } from "@/components/ui/primitives";

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg)] p-4">
      <Card className="max-w-md space-y-4 text-center">
        <WifiOff className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="text-xl font-bold">RakshaMap Offline Mode</h1>
        <p className="text-sm text-[var(--text-muted)]">
          You are currently offline. Live map tiles and real-time D1 safety queries require an internet connection, and RakshaMap never displays stale cached safety statistics as live.
        </p>
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-xs">
          In an emergency, tap to dial India National Emergency:{" "}
          <a href="tel:112" className="font-bold text-red-700 dark:text-red-300 underline">
            112
          </a>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white min-h-[44px]"
        >
          Retry Connection
        </Link>
        <p className="text-[11px] text-[var(--text-muted)]">{CREATOR_CONFIG.attributionText}</p>
      </Card>
    </div>
  );
}

