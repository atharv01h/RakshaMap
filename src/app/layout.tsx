import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { APP_CONFIG } from "@/config/app";
import { CREATOR_CONFIG } from "@/config/creator";
import { AppProviders } from "@/components/providers/AppProviders";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://rakshamap.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: APP_CONFIG.fullTitle,
    template: "%s | RakshaMap India",
  },
  description: APP_CONFIG.description,
  applicationName: APP_CONFIG.name,
  authors: [{ name: CREATOR_CONFIG.name, url: CREATOR_CONFIG.githubUrl }],
  creator: CREATOR_CONFIG.name,
  publisher: CREATOR_CONFIG.name,
  manifest: "/manifest.webmanifest",
  keywords: [
    "RakshaMap",
    "India public safety map",
    "women safety India",
    "NCRB crime statistics",
    "Atharv Hatwar",
    "safety awareness India",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: baseUrl,
    siteName: APP_CONFIG.name,
    title: APP_CONFIG.fullTitle,
    description: `${APP_CONFIG.description} ${CREATOR_CONFIG.attributionText}.`,
  },
  twitter: {
    card: "summary_large_image",
    title: APP_CONFIG.fullTitle,
    description: `${APP_CONFIG.description} ${CREATOR_CONFIG.attributionText}.`,
  },
  alternates: {
    canonical: "/",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f766e" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: APP_CONFIG.fullTitle,
    description: APP_CONFIG.description,
    applicationCategory: "NavigationApplication",
    operatingSystem: "Android, iOS, Windows, Linux, macOS",
    author: {
      "@type": "Person",
      name: CREATOR_CONFIG.name,
      url: CREATOR_CONFIG.githubUrl,
    },
    creator: {
      "@type": "Person",
      name: CREATOR_CONFIG.name,
      url: CREATOR_CONFIG.githubUrl,
    },
    license: "https://www.apache.org/licenses/LICENSE-2.0",
  };

  return (
    <html lang="en" suppressHydrationWarning className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

