/**
 * @file Dynamic client-only loader for IndiaSafetyMap to optimize initial bundle and LCP.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

"use client";

import dynamic from "next/dynamic";
import { Shield } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { CREATOR_CONFIG } from "@/config/creator";
import type { SafetyMode } from "@/lib/risk/engine";

const IndiaSafetyMap = dynamic(
  () => import("./IndiaSafetyMap").then((m) => m.IndiaSafetyMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-dvh w-full flex-col items-center justify-center gap-3 bg-slate-950 text-white px-4 text-center">
        <Shield className="h-10 w-10 text-teal-400 animate-pulse" />
        <p className="text-lg font-bold">{APP_CONFIG.fullTitle}</p>
        <p className="text-xs text-slate-300">Loading interactive India safety map...</p>
        <p className="text-[11px] text-teal-300">{CREATOR_CONFIG.attributionText}</p>
      </div>
    ),
  }
);

export function DynamicMapLoader(props: {
  initialLat?: number;
  initialLng?: number;
  initialZoom?: number;
  initialMode?: SafetyMode;
}) {
  return <IndiaSafetyMap {...props} />;
}

