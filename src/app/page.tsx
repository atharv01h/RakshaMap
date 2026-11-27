import { AppShell } from "@/components/layout/AppShell";
import { DynamicMapLoader } from "@/components/map/DynamicMapLoader";
import type { SafetyMode } from "@/lib/risk/engine";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const lat = typeof sp.lat === "string" ? Number(sp.lat) : undefined;
  const lng = typeof sp.lng === "string" ? Number(sp.lng) : undefined;
  const z = typeof sp.z === "string" ? Number(sp.z) : undefined;
  const mode: SafetyMode | undefined =
    sp.mode === "general_public_safety"
      ? "general_public_safety"
      : sp.mode === "womens_safety"
        ? "womens_safety"
        : undefined;

  return (
    <AppShell fullScreenMap>
      <DynamicMapLoader
        initialLat={Number.isFinite(lat) ? lat : undefined}
        initialLng={Number.isFinite(lng) ? lng : undefined}
        initialZoom={Number.isFinite(z) ? z : undefined}
        initialMode={mode}
      />
    </AppShell>
  );
}

