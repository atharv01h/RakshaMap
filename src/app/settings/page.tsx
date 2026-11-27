"use client";

import { useState } from "react";
import { Settings } from "lucide-react";
import { APP_CONFIG, type SupportedLocale } from "@/config/app";
import { CREATOR_CONFIG } from "@/config/creator";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { useAppStore, type ThemeMode } from "@/store/useAppStore";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card } from "@/components/ui/primitives";

export default function SettingsPage() {
  const {
    locale,
    theme,
    lowBandwidthMode,
    reducedMotion,
    trustedContactName,
    trustedContactPhone,
    setLocale,
    setTheme,
    setLowBandwidthMode,
    setReducedMotion,
    setTrustedContact,
  } = useAppStore();

  const dict = getDictionary(locale);
  const [nameInput, setNameInput] = useState(trustedContactName);
  const [phoneInput, setPhoneInput] = useState(trustedContactPhone);
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSaveTrusted = (e: React.FormEvent) => {
    e.preventDefault();
    setTrustedContact(nameInput.trim(), phoneInput.trim());
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2000);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          {dict.settings.title}
        </h1>

        <Card className="space-y-4">
          <div>
            <label htmlFor="lang-select" className="text-xs font-semibold">
              {dict.settings.language}
            </label>
            <select
              id="lang-select"
              value={locale}
              onChange={(e) => setLocale(e.target.value as SupportedLocale)}
              className="mt-1 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="mr">मराठी (Marathi)</option>
            </select>
          </div>

          <div>
            <label htmlFor="theme-select" className="text-xs font-semibold">
              {dict.settings.theme}
            </label>
            <select
              id="theme-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
              className="mt-1 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            >
              <option value="system">System Default</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm min-h-[52px] cursor-pointer">
            <span>
              <span className="font-semibold block">{dict.settings.lowBandwidth}</span>
              <span className="text-xs text-[var(--text-muted)]">
                Disables vector tile / 3D terrain loading and switches to lightweight 2D mode.
              </span>
            </span>
            <input
              type="checkbox"
              checked={lowBandwidthMode}
              onChange={(e) => setLowBandwidthMode(e.target.checked)}
            />
          </label>

          <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm min-h-[52px] cursor-pointer">
            <span>
              <span className="font-semibold block">{dict.settings.reducedMotion}</span>
              <span className="text-xs text-[var(--text-muted)]">
                Disables animated map fly-to transitions and UI motion.
              </span>
            </span>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
            />
          </label>
        </Card>

        <Card>
          <form onSubmit={handleSaveTrusted} className="space-y-3">
            <h2 className="text-base font-bold">Optional Trusted Emergency Contact (Local Device Only)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Stored strictly in your browser&apos;s local storage for quick one-tap dialing inside the Emergency SOS sheet. Never uploaded to RakshaMap servers.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Contact Name"
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91..."
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit">Save Trusted Contact</Button>
              {savedMsg && <span className="text-xs text-teal-700 font-semibold">Saved locally.</span>}
            </div>
          </form>
        </Card>

        <Card className="text-xs text-[var(--text-muted)] space-y-1">
          <p className="font-semibold text-[var(--text)]">
            {APP_CONFIG.fullTitle} (v{APP_CONFIG.version})
          </p>
          <p>{CREATOR_CONFIG.attributionText}</p>
          <a
            href={CREATOR_CONFIG.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-teal-700 underline dark:text-teal-400"
          >
            {CREATOR_CONFIG.githubUrl}
          </a>
        </Card>
      </div>
    </AppShell>
  );
}

