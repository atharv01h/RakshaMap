/**
 * @file Core application configuration, free-tier quotas, India geospatial bounds, and emergency numbers.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

export const APP_CONFIG = {
  name: "RakshaMap",
  shortName: "RakshaMap",
  tagline: "Navigate India with Confidence",
  fullTitle: "RakshaMap – Navigate India with Confidence",
  description:
    "Open-source geographical public-safety awareness platform covering India with verified historical crime patterns, environmental infrastructure context, route comparison, and emergency assistance.",
  version: "1.0.0",
  defaultLocale: "en" as const,
  supportedLocales: ["en", "hi", "mr"] as const,
  india: {
    center: [78.9629, 20.5937] as [number, number],
    defaultZoom: 4.5,
    /** Approximate bounding box covering India mainland + islands */
    bounds: [68.1, 6.5, 97.4, 37.1] as [number, number, number, number],
    emergencyNumbers: {
      national: "112",
      police: "100",
      womenHelpline: "1091",
      womenDistress: "181",
      ambulance: "108",
      cyberCrime: "1930",
      childHelpline: "1098",
      seniorCitizen: "14567",
    },
  },
  map: {
    openFreeMapLibertyStyle: "https://tiles.openfreemap.org/styles/liberty",
    openFreeMapPositronStyle: "https://tiles.openfreemap.org/styles/positron",
    openFreeMapBrightStyle: "https://tiles.openfreemap.org/styles/bright",
    awsTerrariumDemUrl: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
    attribution: "© OpenFreeMap © OpenMapTiles Data from OpenStreetMap | Elevation: AWS Open Data / Tilezen",
  },
  freeTierQuotas: {
    cloudflareD1: {
      dailyRowReads: 5_000_000,
      dailyRowWrites: 100_000,
      maxStorageBytes: 5 * 1024 * 1024 * 1024,
      warnThresholdRatio: 0.8,
    },
    openRouteService: {
      dailyRequests: 2_000,
    },
    turnstile: {
      monthlyAssessments: Infinity,
      widgetsPerAccount: 20,
    },
  },
} as const;

export type SupportedLocale = (typeof APP_CONFIG.supportedLocales)[number];

