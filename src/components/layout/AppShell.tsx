/**
 * @file Responsive navigation shell (desktop header, mobile thumb-friendly bottom nav, creator footer).
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Compass,
  Flag,
  MapPin,
  Route,
  Settings,
  Shield,
  ShieldAlert,
} from "lucide-react";
import { CREATOR_CONFIG } from "@/config/creator";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";
import { EmergencyFab } from "@/components/emergency/EmergencyFab";

export function AppShell({
  children,
  fullScreenMap = false,
}: {
  children: React.ReactNode;
  fullScreenMap?: boolean;
}) {
  const pathname = usePathname();
  const locale = useAppStore((s) => s.locale);
  const dict = getDictionary(locale);

  const primaryNav = [
    { href: "/", label: dict.nav.map, icon: MapPin },
    { href: "/statistics", label: dict.nav.statistics, icon: BarChart3 },
    { href: "/routes", label: dict.nav.routes, icon: Route },
    { href: "/report", label: dict.nav.report, icon: Flag },
    { href: "/emergency", label: dict.nav.emergency, icon: ShieldAlert },
  ];

  const secondaryNav = [
    { href: "/advisories", label: dict.nav.advisories },
    { href: "/methodology", label: dict.nav.methodology },
    { href: "/sources", label: dict.nav.sources },
    { href: "/coverage", label: dict.nav.coverage },
    { href: "/about", label: dict.nav.about },
    { href: "/creator", label: dict.nav.creator },
    { href: "/settings", label: dict.nav.settings },
  ];

  return (
    <div className={cn("min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--text)]", fullScreenMap && "h-dvh overflow-hidden")}>
      {!fullScreenMap && (
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
            <Link
              href="/"
              className="flex items-center gap-2.5 font-bold tracking-tight min-h-[44px]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-base">{dict.appName}</span>
                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                  {dict.tagline}
                </span>
              </span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {primaryNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium min-h-[44px] transition-colors",
                      active
                        ? "bg-teal-700 text-white"
                        : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5">
              <Link
                href="/methodology"
                className="hidden lg:inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-muted)] min-h-[44px]"
              >
                <BookOpen className="h-4 w-4" />
                {dict.nav.methodology}
              </Link>
              <Link
                href="/settings"
                aria-label={dict.nav.settings}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] h-11 w-11 hover:bg-[var(--surface-muted)]"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </header>
      )}

      <main className={cn("flex-1", fullScreenMap ? "relative h-full w-full overflow-hidden" : "pb-20 md:pb-0")}>
        {children}
      </main>

      {!fullScreenMap && (
        <footer className="border-t border-[var(--border)] bg-[var(--surface)] pb-20 md:pb-6">
          <div className="mx-auto max-w-7xl px-4 py-8 grid gap-6 md:grid-cols-3 text-sm">
            <div>
              <div className="flex items-center gap-2 font-bold text-base">
                <Compass className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                <span>RakshaMap India</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                {CREATOR_CONFIG.mission}
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Platform & Transparency
              </h2>
              <ul className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
                {secondaryNav.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-block py-1 text-[var(--text-muted)] hover:text-teal-700 dark:hover:text-teal-400"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/privacy" className="inline-block py-1 text-[var(--text-muted)] hover:text-teal-700">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="inline-block py-1 text-[var(--text-muted)] hover:text-teal-700">
                    Terms of Use
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="inline-block py-1 text-[var(--text-muted)] hover:text-teal-700">
                    {dict.nav.admin}
                  </Link>
                </li>
              </ul>
            </div>
            <div className="flex flex-col justify-between gap-2 text-xs text-[var(--text-muted)]">
              <div>
                <p className="font-semibold text-[var(--text)]">
                  {CREATOR_CONFIG.attributionText}
                </p>
                <a
                  href={CREATOR_CONFIG.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-teal-700 underline hover:text-teal-800 dark:text-teal-400"
                >
                  github.com/{CREATOR_CONFIG.githubUsername}
                </a>
              </div>
              <p>{CREATOR_CONFIG.copyrightNotice}</p>
            </div>
          </div>
        </footer>
      )}

      {/* Thumb-friendly mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur pb-[var(--safe-bottom)]"
      >
        <div className="grid grid-cols-5">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-2 min-h-[52px] text-[11px] font-medium",
                  active
                    ? "text-teal-700 dark:text-teal-400"
                    : "text-[var(--text-muted)]"
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate max-w-[68px]">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <EmergencyFab />
    </div>
  );
}

