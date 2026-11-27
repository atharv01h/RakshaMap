/**
 * @file Zustand application state store persisted selectively in localStorage.
 * Never transmits user coordinates or trusted contacts to servers automatically.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SupportedLocale } from "@/config/app";
import type { SafetyMode } from "@/lib/risk/engine";
import type { TimeWindowId } from "@/lib/risk/street-advisory";

export type ThemeMode = "light" | "dark" | "system";
export type MapViewMode = "2d" | "3d";
export type TimeFilterMode = "now" | TimeWindowId;

interface AppState {
  locale: SupportedLocale;
  theme: ThemeMode;
  safetyMode: SafetyMode;
  mapViewMode: MapViewMode;
  timeFilter: TimeFilterMode;
  showStreetsOverlay: boolean;
  showH3Overlay: boolean;
  showHeatmap: boolean;
  showFacilities: boolean;
  showEnvironmental: boolean;
  lowBandwidthMode: boolean;
  reducedMotion: boolean;
  trustedContactName: string;
  trustedContactPhone: string;
  setLocale: (locale: SupportedLocale) => void;
  setTheme: (theme: ThemeMode) => void;
  setSafetyMode: (mode: SafetyMode) => void;
  setMapViewMode: (view: MapViewMode) => void;
  setTimeFilter: (time: TimeFilterMode) => void;
  toggleLayer: (
    layer:
      | "showStreetsOverlay"
      | "showH3Overlay"
      | "showHeatmap"
      | "showFacilities"
      | "showEnvironmental"
  ) => void;
  setLowBandwidthMode: (val: boolean) => void;
  setReducedMotion: (val: boolean) => void;
  setTrustedContact: (name: string, phone: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      locale: "en",
      theme: "system",
      safetyMode: "womens_safety",
      mapViewMode: "2d",
      timeFilter: "now",
      showStreetsOverlay: true,
      showH3Overlay: true,
      showHeatmap: true,
      showFacilities: true,
      showEnvironmental: false,
      lowBandwidthMode: false,
      reducedMotion: false,
      trustedContactName: "",
      trustedContactPhone: "",
      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
      setSafetyMode: (safetyMode) => set({ safetyMode }),
      setMapViewMode: (mapViewMode) => set({ mapViewMode }),
      setTimeFilter: (timeFilter) => set({ timeFilter }),
      toggleLayer: (layer) => set((state) => ({ [layer]: !state[layer] })),
      setLowBandwidthMode: (lowBandwidthMode) => set({ lowBandwidthMode }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      setTrustedContact: (trustedContactName, trustedContactPhone) =>
        set({ trustedContactName, trustedContactPhone }),
    }),
    {
      name: "rakshamap-preferences-v1",
      partialize: (state) => ({
        locale: state.locale,
        theme: state.theme,
        safetyMode: state.safetyMode,
        lowBandwidthMode: state.lowBandwidthMode,
        reducedMotion: state.reducedMotion,
        trustedContactName: state.trustedContactName,
        trustedContactPhone: state.trustedContactPhone,
      }),
    }
  )
);
