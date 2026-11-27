/**
 * @file Floating Emergency SOS 112 assistance button & modal.
 * Requests geolocation ONLY on explicit user click; never auto-dials or sends data silently.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

"use client";

import { useState } from "react";
import Link from "next/link";
import { Copy, Check, PhoneCall, Share2, ShieldAlert, X } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/primitives";

export function EmergencyFab() {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const locale = useAppStore((s) => s.locale);
  const trustedName = useAppStore((s) => s.trustedContactName);
  const trustedPhone = useAppStore((s) => s.trustedContactPhone);
  const dict = getDictionary(locale);

  const requestLocation = () => {
    setLocError(null);
    if (!navigator.geolocation) {
      setLocError("Geolocation is not supported by this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      () => {
        setLocError(dict.messages.locationDenied);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const shareText = coords
    ? `RakshaMap Emergency Location: ${coords.lat}, ${coords.lng} (https://www.openstreetmap.org/?mlat=${coords.lat}&mlon=${coords.lng}#map=16/${coords.lat}/${coords.lng})`
    : "RakshaMap India Emergency Assistance — Dial 112 for Police/Ambulance/Fire.";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setLocError("Clipboard permission unavailable.");
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "RakshaMap Emergency Location", text: shareText });
      } catch {
        // user cancelled native share
      }
    } else {
      await handleCopy();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={dict.emergency.buttonLabel}
        className="fixed bottom-16 right-4 md:bottom-6 md:right-6 z-40 inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-lg hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 min-h-[48px] cursor-pointer"
      >
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        <span>{dict.emergency.buttonLabel}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="emergency-dialog-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="emergency-dialog-title" className="text-lg font-bold text-red-600 dark:text-red-400">
                  Emergency Assistance (India)
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {dict.emergency.disclaimer}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                aria-label="Close emergency dialog"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="mt-4 grid gap-2.5">
              <a
                href={`tel:${APP_CONFIG.india.emergencyNumbers.national}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700 min-h-[48px]"
              >
                <PhoneCall className="h-4 w-4" />
                {dict.emergency.call112}
              </a>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <a
                  href={`tel:${APP_CONFIG.india.emergencyNumbers.womenHelpline}`}
                  className="flex items-center justify-center rounded-xl border border-[var(--border)] px-3 py-2.5 font-semibold hover:bg-[var(--surface-muted)] min-h-[44px]"
                >
                  Women Helpline: 1091
                </a>
                <a
                  href={`tel:${APP_CONFIG.india.emergencyNumbers.ambulance}`}
                  className="flex items-center justify-center rounded-xl border border-[var(--border)] px-3 py-2.5 font-semibold hover:bg-[var(--surface-muted)] min-h-[44px]"
                >
                  Ambulance: 108
                </a>
              </div>

              {trustedPhone && (
                <a
                  href={`tel:${trustedPhone}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-600/40 bg-teal-50 dark:bg-teal-950/50 px-4 py-2.5 text-xs font-semibold text-teal-900 dark:text-teal-200 min-h-[44px]"
                >
                  <PhoneCall className="h-4 w-4" />
                  Call Trusted Contact ({trustedName || trustedPhone})
                </a>
              )}

              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {coords ? `Location: ${coords.lat}, ${coords.lng}` : "Location not fetched yet"}
                  </span>
                  <Button variant="outline" size="sm" onClick={requestLocation}>
                    Get GPS
                  </Button>
                </div>
                {locError && <p className="mt-1.5 text-red-600 dark:text-red-400">{locError}</p>}
                <div className="mt-2.5 flex gap-2">
                  <Button variant="secondary" size="sm" className="flex-1" onClick={handleCopy}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copied" : dict.emergency.copyLocation}
                  </Button>
                  <Button variant="secondary" size="sm" className="flex-1" onClick={handleShare}>
                    <Share2 className="h-4 w-4" />
                    {dict.emergency.shareLocation}
                  </Button>
                </div>
              </div>

              <Link
                href="/emergency"
                onClick={() => setOpen(false)}
                className="text-center text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 py-2"
              >
                View nearby police stations, hospitals & official guidance →
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

