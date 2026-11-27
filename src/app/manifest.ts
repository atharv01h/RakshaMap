import type { MetadataRoute } from "next";
import { APP_CONFIG } from "@/config/app";
import { CREATOR_CONFIG } from "@/config/creator";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_CONFIG.fullTitle} — ${CREATOR_CONFIG.name}`,
    short_name: APP_CONFIG.shortName,
    description: `${APP_CONFIG.description} ${CREATOR_CONFIG.attributionText}.`,
    start_url: "/",
    display: "standalone",
    background_color: "#020617",
    theme_color: "#0f766e",
    orientation: "any",
    categories: ["navigation", "utilities", "social"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}

