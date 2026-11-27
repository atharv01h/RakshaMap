"use client";

import { useState } from "react";
import { Hospital, LocateFixed, PhoneCall, ShieldAlert, Siren } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { CREATOR_CONFIG } from "@/config/creator";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card } from "@/components/ui/primitives";
import type { InspectLocationResponse } from "@/components/map/LocationSafetySheet";

export default function EmergencyPage() {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearby, setNearby] = useState<InspectLocationResponse["environmental"] | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const findNearbyFacilities = () => {
    setErr(null);
    if (!navigator.geolocation) {
      setErr("Geolocation is unavailable in this browser.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        try {
          const res = await fetch(
            `/api/locations/inspect?lat=${lat}&lng=${lng}&includeFacilities=true`
          );
          const data = (await res.json()) as InspectLocationResponse;
          setNearby(data.environmental);
        } catch {
          setErr("Unable to query nearby OpenStreetMap facilities right now.");
        } finally {
          setLoading(false);
        }
      },
      () => {
        setLoading(false);
        setErr("Location permission denied. You can still dial 112 directly.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const helplines = [
    { name: "National Emergency (Police / Fire / Medical)", num: APP_CONFIG.india.emergencyNumbers.national },
    { name: "Women Helpline (Police)", num: APP_CONFIG.india.emergencyNumbers.womenHelpline },
    { name: "Women in Distress (WCD)", num: APP_CONFIG.india.emergencyNumbers.womenDistress },
    { name: "Ambulance / Medical Emergency", num: APP_CONFIG.india.emergencyNumbers.ambulance },
    { name: "National Cybercrime Helpline", num: APP_CONFIG.india.emergencyNumbers.cyberCrime },
    { name: "Childline India", num: APP_CONFIG.india.emergencyNumbers.childHelpline },
    { name: "Senior Citizen Helpline (Elder Line)", num: APP_CONFIG.india.emergencyNumbers.seniorCitizen },
  ];

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-red-600 dark:text-red-400">
            <ShieldAlert className="h-6 w-6" />
            Emergency Assistance (India)
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Tapping any helpline opens your device dialer. RakshaMap never places calls automatically or claims authorities have been notified.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {helplines.map((h) => (
            <a
              key={h.num}
              href={`tel:${h.num}`}
              className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-red-500 min-h-[60px]"
            >
              <span className="text-sm font-semibold">{h.name}</span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-sm font-bold text-white">
                <PhoneCall className="h-4 w-4" />
                {h.num}
              </span>
            </a>
          ))}
        </div>

        <Card className="border-teal-600/30 bg-teal-50/60 dark:bg-teal-950/25 space-y-1.5">
          <p className="text-xs font-bold text-teal-800 dark:text-teal-300">
            {CREATOR_CONFIG.safetyMessageTitle}
          </p>
          <p className="text-sm italic">&ldquo;{CREATOR_CONFIG.safetyMessage}&rdquo;</p>
          <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
            — {CREATOR_CONFIG.name} (
            <a
              href={CREATOR_CONFIG.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              github.com/{CREATOR_CONFIG.githubUsername}
            </a>
            )
          </p>
        </Card>

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Nearby Police Stations &amp; Hospitals</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Location permission is requested only when you tap the button below.
              </p>
            </div>
            <Button onClick={findNearbyFacilities} disabled={loading}>
              <LocateFixed className="h-4 w-4" />
              {loading ? "Searching nearby..." : "Find Nearby Facilities"}
            </Button>
          </div>

          {coords && (
            <p className="text-xs font-mono text-[var(--text-muted)]">
              Current GPS: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </p>
          )}
          {err && <p className="text-xs text-red-600">{err}</p>}

          {nearby && (
            <div className="space-y-2">
              {!nearby.available ? (
                <p className="text-xs text-[var(--text-muted)]">{nearby.message}</p>
              ) : nearby.facilities.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No mapped police stations or hospitals returned within 2.5 km in OpenStreetMap.
                </p>
              ) : (
                nearby.facilities
                  .filter((f) => f.kind === "police" || f.kind === "hospital")
                  .map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        {f.kind === "police" ? (
                          <Siren className="h-4 w-4 text-blue-600" />
                        ) : (
                          <Hospital className="h-4 w-4 text-red-600" />
                        )}
                        <div>
                          <p className="font-semibold">{f.name}</p>
                          {f.address && <p className="text-[11px] text-[var(--text-muted)]">{f.address}</p>}
                        </div>
                      </div>
                      <span className="font-mono font-semibold">
                        {(f.distanceMeters / 1000).toFixed(2)} km
                      </span>
                    </div>
                  ))
              )}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

