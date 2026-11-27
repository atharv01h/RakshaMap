/**
 * @file Interactive 2D & 3D India public-safety map powered by MapLibre GL JS, OpenFreeMap vector tiles,
 * AWS Terrarium 3D DEM terrain, live OpenStreetMap street readiness highlighting, and H3 spatial cells.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import maplibregl from "maplibre-gl";
import { cellToBoundary } from "h3-js";
import { useQuery } from "@tanstack/react-query";
import {
  Box,
  Clock,
  Compass,
  Info,
  Layers,
  LocateFixed,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { CREATOR_CONFIG } from "@/config/creator";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { RISK_BAND_META, type RiskBand, type SafetyMode } from "@/lib/risk/engine";
import type { GeocodeCandidate } from "@/lib/geo/geocoder";
import { cn } from "@/lib/utils";
import { useAppStore, type TimeFilterMode } from "@/store/useAppStore";
import { RiskBadge } from "@/components/safety/RiskBadge";
import {
  LocationSafetySheet,
  type InspectLocationResponse,
} from "./LocationSafetySheet";

interface ViewportStateItem {
  id: string;
  name: string;
  code: string;
  centroid_lat: number;
  centroid_lng: number;
  risk_band: RiskBand | null;
  verified_incidents_total: number | null;
}

interface ViewportCityItem {
  id: string;
  name: string;
  centroid_lat: number;
  centroid_lng: number;
  is_metro: number;
  risk_band: RiskBand | null;
  verified_incidents_total: number | null;
}

interface ViewportCellItem {
  h3_index: string;
  centroid_lat: number;
  centroid_lng: number;
  activeRiskBand: RiskBand;
  data_confidence: number;
  verified_incident_count: number;
}

interface ViewportApiResponse {
  mode: SafetyMode;
  states: ViewportStateItem[];
  cities: ViewportCityItem[];
  spatialCells: ViewportCellItem[];
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function IndiaSafetyMap({
  initialLat,
  initialLng,
  initialZoom,
  initialMode,
}: {
  initialLat?: number;
  initialLng?: number;
  initialZoom?: number;
  initialMode?: SafetyMode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const locale = useAppStore((s) => s.locale);
  const safetyMode = useAppStore((s) => s.safetyMode);
  const setSafetyMode = useAppStore((s) => s.setSafetyMode);
  const mapViewMode = useAppStore((s) => s.mapViewMode);
  const setMapViewMode = useAppStore((s) => s.setMapViewMode);
  const timeFilter = useAppStore((s) => s.timeFilter);
  const setTimeFilter = useAppStore((s) => s.setTimeFilter);
  const showStreetsOverlay = useAppStore((s) => s.showStreetsOverlay);
  const showH3Overlay = useAppStore((s) => s.showH3Overlay);
  const showHeatmap = useAppStore((s) => s.showHeatmap);
  const toggleLayer = useAppStore((s) => s.toggleLayer);
  const lowBandwidthMode = useAppStore((s) => s.lowBandwidthMode);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  const dict = getDictionary(locale);

  const [webglSupported, setWebglSupported] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [buildingNote, setBuildingNote] = useState<string | null>(null);

  const [viewport, setViewport] = useState({
    lat: initialLat ?? APP_CONFIG.india.center[1],
    lng: initialLng ?? APP_CONFIG.india.center[0],
    zoom: initialZoom ?? APP_CONFIG.india.defaultZoom,
    minLat: 6.5,
    maxLat: 37.5,
    minLng: 68.0,
    maxLng: 97.5,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<GeocodeCandidate[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);

  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [inspectData, setInspectData] = useState<InspectLocationResponse | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);

  useEffect(() => {
    if (initialMode) setSafetyMode(initialMode);
  }, [initialMode, setSafetyMode]);

  useEffect(() => {
    setWebglSupported(detectWebGLSupport());
    const nav = navigator as Navigator & { deviceMemory?: number };
    if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) {
      setMapViewMode("2d");
    }
  }, [setMapViewMode]);

  const inspectCoordinates = useCallback(
    async (
      lat: number,
      lng: number,
      vtSignals?: {
        buildings: number;
        pois: number;
        transit: number;
        roadClass?: string;
        streetName?: string;
        landuse?: string;
      }
    ) => {
      setSelectedCoords({ lat, lng });
      setInspectLoading(true);
      setInspectError(null);
      try {
        const params = new URLSearchParams({
          lat: lat.toFixed(5),
          lng: lng.toFixed(5),
          mode: safetyMode,
          includeFacilities: lowBandwidthMode ? "false" : "true",
        });
        if (vtSignals) {
          params.set("vtBuildings", String(vtSignals.buildings));
          params.set("vtPois", String(vtSignals.pois));
          params.set("vtTransit", String(vtSignals.transit));
          if (vtSignals.roadClass) params.set("vtRoadClass", vtSignals.roadClass);
          if (vtSignals.streetName) params.set("vtStreetName", vtSignals.streetName);
          if (vtSignals.landuse) params.set("vtLanduse", vtSignals.landuse);
        }
        const res = await fetch(`/api/locations/inspect?${params.toString()}`);
        if (!res.ok) throw new Error(`Inspection failed (${res.status})`);
        const data = (await res.json()) as InspectLocationResponse;
        setInspectData(data);
      } catch (err) {
        setInspectError(err instanceof Error ? err.message : "Failed to inspect location");
      } finally {
        setInspectLoading(false);
      }
    },
    [safetyMode, lowBandwidthMode]
  );

  // Viewport safety query
  const viewportQuery = useQuery<ViewportApiResponse>({
    queryKey: [
      "viewport-safety",
      safetyMode,
      viewport.minLat.toFixed(1),
      viewport.maxLat.toFixed(1),
      viewport.minLng.toFixed(1),
      viewport.maxLng.toFixed(1),
      Math.round(viewport.zoom),
    ],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        minLat: String(viewport.minLat),
        maxLat: String(viewport.maxLat),
        minLng: String(viewport.minLng),
        maxLng: String(viewport.maxLng),
        mode: safetyMode,
        zoom: String(viewport.zoom),
      });
      const res = await fetch(`/api/map/viewport?${params.toString()}`, { signal });
      if (!res.ok) throw new Error("Viewport query failed");
      return res.json();
    },
  });

  // Live OpenStreetMap Street Highlighting query when zoomed into any town/city/village (zoom >= 13.5)
  const streetsQuery = useQuery<{ available: boolean; geojson: GeoJSON.FeatureCollection }>({
    queryKey: [
      "viewport-streets",
      viewport.lat.toFixed(3),
      viewport.lng.toFixed(3),
    ],
    enabled: showStreetsOverlay && !lowBandwidthMode && viewport.zoom >= 13.5,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        minLat: String(viewport.minLat),
        maxLat: String(viewport.maxLat),
        minLng: String(viewport.minLng),
        maxLng: String(viewport.maxLng),
      });
      const res = await fetch(`/api/map/streets?${params.toString()}`, { signal });
      if (!res.ok) throw new Error("Streets query failed");
      return res.json();
    },
  });

  // Debounced location search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/locations/search?q=${encodeURIComponent(q)}`, {
          signal: ctrl.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { results: GeocodeCandidate[] };
          setSearchResults(data.results);
          setSearchOpen(true);
        }
      } catch {
        // aborted
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [searchQuery]);

  // Initialize MapLibre GL JS
  useEffect(() => {
    if (!webglSupported || lowBandwidthMode || !containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: APP_CONFIG.map.openFreeMapLibertyStyle,
      center: [viewport.lng, viewport.lat],
      zoom: viewport.zoom,
      minZoom: 3.5,
      maxZoom: 18,
      maxBounds: [
        [63.0, 4.0],
        [102.0, 40.0],
      ],
      attributionControl: false,
      pitchWithRotate: true,
      dragRotate: true,
      touchZoomRotate: true,
    });

    mapRef.current = map;

    const syncBounds = () => {
      const b = map.getBounds();
      const c = map.getCenter();
      setViewport({
        lat: c.lat,
        lng: c.lng,
        zoom: map.getZoom(),
        minLat: Math.max(6.0, b.getSouth()),
        maxLat: Math.min(38.0, b.getNorth()),
        minLng: Math.max(67.5, b.getWest()),
        maxLng: Math.min(98.0, b.getEast()),
      });
    };

    map.on("load", () => {
      setMapReady(true);
      syncBounds();

      map.addSource("rakshamap-h3", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "rakshamap-h3-fill",
        type: "fill",
        source: "rakshamap-h3",
        paint: {
          "fill-color": ["get", "color"],
          "fill-opacity": 0.25,
        },
      });
      map.addLayer({
        id: "rakshamap-h3-outline",
        type: "line",
        source: "rakshamap-h3",
        paint: {
          "line-color": ["get", "color"],
          "line-width": 1.5,
          "line-opacity": 0.75,
        },
      });

      map.addSource("rakshamap-heat", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "rakshamap-heatmap",
        type: "heatmap",
        source: "rakshamap-heat",
        maxzoom: 13,
        paint: {
          "heatmap-weight": ["get", "weight"],
          "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 4, 0.7, 11, 1.8],
          "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 4, 24, 11, 46],
          "heatmap-opacity": 0.5,
          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0,
            "rgba(15,118,110,0)",
            0.25,
            "rgba(202,138,4,0.45)",
            0.55,
            "rgba(234,88,12,0.7)",
            0.85,
            "rgba(220,38,38,0.85)",
          ],
        },
      });

      // Live Street Readiness Highlighting Layer (zoom >= 13.5)
      map.addSource("rakshamap-streets", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "rakshamap-streets-line",
        type: "line",
        source: "rakshamap-streets",
        minzoom: 13,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["interpolate", ["linear"], ["zoom"], 13, 3, 17, 7],
          "line-opacity": 0.85,
        },
      });

      map.on("mouseenter", "rakshamap-streets-line", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "rakshamap-streets-line", () => {
        map.getCanvas().style.cursor = "";
      });

      map.addSource("aws-terrain", {
        type: "raster-dem",
        tiles: [APP_CONFIG.map.awsTerrariumDemUrl],
        tileSize: 256,
        encoding: "terrarium",
        maxzoom: 15,
      });

      const styleSources = map.getStyle().sources;
      const vectorSourceName = Object.keys(styleSources).find(
        (key) => styleSources[key]?.type === "vector"
      );
      if (vectorSourceName) {
        // Instant vector-tile street highlighting across ALL of India (zero Overpass rate limits)
        map.addLayer({
          id: "rakshamap-vt-streets",
          source: vectorSourceName,
          "source-layer": "transportation",
          type: "line",
          minzoom: 12.5,
          filter: [
            "in",
            ["get", "class"],
            ["literal", ["trunk", "primary", "secondary", "tertiary", "minor", "service", "pedestrian", "path", "track"]],
          ],
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": [
              "match",
              ["get", "class"],
              ["trunk", "primary", "secondary", "pedestrian"],
              "#15803d",
              ["tertiary", "minor"],
              "#ca8a04",
              "#ea580c",
            ],
            "line-width": ["interpolate", ["linear"], ["zoom"], 12.5, 2, 16.5, 5.5],
            "line-opacity": 0.55,
          },
        });

        map.addLayer({
          id: "rakshamap-3d-buildings",
          source: vectorSourceName,
          "source-layer": "building",
          type: "fill-extrusion",
          minzoom: 14,
          layout: { visibility: "none" },
          paint: {
            "fill-extrusion-color": [
              "case",
              ["has", "render_height"],
              "#0f766e",
              "#64748b",
            ],
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], 12],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.78,
          },
        });
      }
    });

    map.on("moveend", syncBounds);

    map.on("click", (e) => {
      if (map.getLayer("rakshamap-3d-buildings")) {
        const buildings = map.queryRenderedFeatures(e.point, {
          layers: ["rakshamap-3d-buildings"],
        });
        if (buildings.length > 0) {
          const props = buildings[0]!.properties ?? {};
          const measured = props.render_height !== undefined;
          setBuildingNote(
            measured
              ? `Selected building: Measured height ${props.render_height}m (OpenStreetMap).`
              : "Selected building: Estimated height ~12m (exact height tag unavailable in OSM)."
          );
        } else {
          setBuildingNote(null);
        }
      }

      // Query raw decoded OpenFreeMap vector tiles around clicked coordinate (bypasses zoom/label hiding!)
      const styleSources = map.getStyle().sources;
      const vectorSourceId = Object.keys(styleSources).find(
        (key) => styleSources[key]?.type === "vector"
      );

      let buildingsCount = 0;
      let poisCount = 0;
      let transitCount = 0;
      let roadClass: string | undefined;
      let streetName: string | undefined;
      let landuse: string | undefined;

      const delta = 0.0025; // ~550m box around clicked street
      const cLat = e.lngLat.lat;
      const cLng = e.lngLat.lng;
      const inBox = (geom: GeoJSON.Geometry): boolean => {
        if (geom.type === "Point") {
          const [x, y] = geom.coordinates;
          return x !== undefined && y !== undefined && Math.abs(x - cLng) <= delta && Math.abs(y - cLat) <= delta;
        }
        const ring =
          geom.type === "Polygon"
            ? geom.coordinates[0]
            : geom.type === "MultiPolygon"
              ? geom.coordinates[0]?.[0]
              : geom.type === "LineString"
                ? geom.coordinates
                : undefined;
        const pt = ring?.[0];
        return Boolean(pt && pt[0] !== undefined && pt[1] !== undefined && Math.abs(pt[0] - cLng) <= delta && Math.abs(pt[1] - cLat) <= delta);
      };

      if (vectorSourceId) {
        const seenB = new Set<string>();
        for (const f of map.querySourceFeatures(vectorSourceId, { sourceLayer: "building" })) {
          if (inBox(f.geometry)) {
            const k = JSON.stringify((f.geometry as GeoJSON.Polygon).coordinates?.[0]?.[0] ?? f.id);
            if (!seenB.has(k)) {
              seenB.add(k);
              buildingsCount += 1;
            }
          }
        }
        const seenP = new Set<string>();
        for (const f of map.querySourceFeatures(vectorSourceId, { sourceLayer: "poi" })) {
          if (f.geometry.type === "Point" && inBox(f.geometry)) {
            const k = `${f.geometry.coordinates[0]?.toFixed(5)},${f.geometry.coordinates[1]?.toFixed(5)}`;
            if (!seenP.has(k)) {
              seenP.add(k);
              poisCount += 1;
              const cls = String(f.properties?.class || "");
              if (cls === "bus" || cls === "rail" || cls === "railway") transitCount += 1;
            }
          }
        }
      }

      const nearStreetBox: [maplibregl.PointLike, maplibregl.PointLike] = [
        [e.point.x - 18, e.point.y - 18],
        [e.point.x + 18, e.point.y + 18],
      ];
      for (const f of map.queryRenderedFeatures(nearStreetBox)) {
        if (f.sourceLayer === "transportation" && !roadClass) {
          roadClass = String(f.properties?.class || "");
        }
        if (f.sourceLayer === "transportation_name" && !streetName && f.properties?.name) {
          streetName = String(f.properties.name);
        }
        if (f.sourceLayer === "landuse" && !landuse) {
          landuse = String(f.properties?.class || "");
        }
      }

      inspectCoordinates(e.lngLat.lat, e.lngLat.lng, {
        buildings: buildingsCount,
        pois: poisCount,
        transit: transitCount,
        roadClass,
        streetName,
        landuse,
      });
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglSupported, lowBandwidthMode]);

  // 2D / 3D toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const is3d = mapViewMode === "3d";
    map.easeTo({
      pitch: is3d ? 52 : 0,
      bearing: is3d ? -15 : 0,
      duration: reducedMotion ? 0 : 650,
    });
    if (map.getSource("aws-terrain")) {
      map.setTerrain(is3d ? { source: "aws-terrain", exaggeration: 1.35 } : null);
    }
    if (map.getLayer("rakshamap-3d-buildings")) {
      map.setLayoutProperty("rakshamap-3d-buildings", "visibility", is3d ? "visible" : "none");
    }
  }, [mapViewMode, mapReady, reducedMotion]);

  // Sync live street GeoJSON layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource("rakshamap-streets") as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(
        streetsQuery.data?.geojson ?? { type: "FeatureCollection", features: [] }
      );
    }
    if (map.getLayer("rakshamap-streets-line")) {
      map.setLayoutProperty(
        "rakshamap-streets-line",
        "visibility",
        showStreetsOverlay && viewport.zoom >= 13 ? "visible" : "none"
      );
    }
    if (map.getLayer("rakshamap-vt-streets")) {
      map.setLayoutProperty(
        "rakshamap-vt-streets",
        "visibility",
        showStreetsOverlay && viewport.zoom >= 12.5 ? "visible" : "none"
      );
    }
  }, [mapReady, streetsQuery.data, showStreetsOverlay, viewport.zoom]);

  const h3GeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    const cells = viewportQuery.data?.spatialCells ?? [];
    return {
      type: "FeatureCollection",
      features: cells.map((cell) => ({
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [cellToBoundary(cell.h3_index, true)] },
        properties: {
          h3_index: cell.h3_index,
          band: cell.activeRiskBand,
          color: RISK_BAND_META[cell.activeRiskBand]?.hex ?? RISK_BAND_META.grey.hex,
        },
      })),
    };
  }, [viewportQuery.data]);

  const heatGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    const states = viewportQuery.data?.states ?? [];
    return {
      type: "FeatureCollection",
      features: states
        .filter((s) => (s.verified_incidents_total ?? 0) > 0)
        .map((s) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [s.centroid_lng, s.centroid_lat] },
          properties: {
            weight: Math.min(1, Math.log10((s.verified_incidents_total ?? 1) + 1) / 5.5),
          },
        })),
    };
  }, [viewportQuery.data]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const h3Source = map.getSource("rakshamap-h3") as maplibregl.GeoJSONSource | undefined;
    if (h3Source) h3Source.setData(h3GeoJson);

    const heatSource = map.getSource("rakshamap-heat") as maplibregl.GeoJSONSource | undefined;
    if (heatSource) heatSource.setData(heatGeoJson);

    if (map.getLayer("rakshamap-h3-fill")) {
      map.setLayoutProperty("rakshamap-h3-fill", "visibility", showH3Overlay ? "visible" : "none");
      map.setLayoutProperty("rakshamap-h3-outline", "visibility", showH3Overlay ? "visible" : "none");
    }
    if (map.getLayer("rakshamap-heatmap")) {
      map.setLayoutProperty("rakshamap-heatmap", "visibility", showHeatmap ? "visible" : "none");
    }

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // State markers when zoomed out (< 7.5)
    if (viewport.zoom < 7.5) {
      for (const s of viewportQuery.data?.states ?? []) {
        const band: RiskBand = s.risk_band ?? "grey";
        const meta = RISK_BAND_META[band];
        const el = document.createElement("button");
        el.type = "button";
        el.className =
          "rounded-full border border-white/80 px-2 py-0.5 text-[10px] font-bold text-white shadow cursor-pointer transition-transform hover:scale-105";
        el.style.backgroundColor = meta.hex;
        el.textContent = `${s.code} [${meta.accessibleBadge}]`;
        el.setAttribute("aria-label", `${s.name}: ${meta.label}`);
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          inspectCoordinates(s.centroid_lat, s.centroid_lng);
        });
        markersRef.current.push(
          new maplibregl.Marker({ element: el })
            .setLngLat([s.centroid_lng, s.centroid_lat])
            .addTo(map)
        );
      }
    }

    // Major city markers (zoom >= 5 && zoom < 13)
    if (viewport.zoom >= 5 && viewport.zoom < 13) {
      for (const c of viewportQuery.data?.cities ?? []) {
        const band: RiskBand = c.risk_band ?? "grey";
        const meta = RISK_BAND_META[band];
        const el = document.createElement("button");
        el.type = "button";
        el.className =
          "rounded-xl border border-white/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-md cursor-pointer transition-transform hover:scale-105";
        el.style.backgroundColor = meta.hex;
        el.textContent = `${c.name.split("/")[0]?.trim()} •`;
        el.setAttribute("aria-label", `${c.name}: ${meta.label}`);
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          map.flyTo({ center: [c.centroid_lng, c.centroid_lat], zoom: 14, duration: reducedMotion ? 0 : 750 });
          inspectCoordinates(c.centroid_lat, c.centroid_lng);
        });
        markersRef.current.push(
          new maplibregl.Marker({ element: el })
            .setLngLat([c.centroid_lng, c.centroid_lat])
            .addTo(map)
        );
      }
    }
  }, [
    mapReady,
    h3GeoJson,
    heatGeoJson,
    showH3Overlay,
    showHeatmap,
    viewportQuery.data,
    viewport.zoom,
    reducedMotion,
    inspectCoordinates,
  ]);

  const handleSelectCandidate = (item: GeocodeCandidate) => {
    setSearchOpen(false);
    setSearchQuery(item.label);
    const targetZoom = item.entityType === "state" ? 6.5 : item.entityType === "city" ? 14 : 15;
    mapRef.current?.flyTo({
      center: [item.lng, item.lat],
      zoom: targetZoom,
      duration: reducedMotion ? 0 : 900,
    });
    inspectCoordinates(item.lat, item.lng);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        mapRef.current?.flyTo({
          center: [longitude, latitude],
          zoom: 15,
          duration: reducedMotion ? 0 : 900,
        });
        inspectCoordinates(latitude, longitude);
      },
      () => setInspectError(dict.messages.locationDenied),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleShareLink = async () => {
    const c = selectedCoords ?? { lat: viewport.lat, lng: viewport.lng };
    const url = `${window.location.origin}/?lat=${c.lat.toFixed(4)}&lng=${c.lng.toFixed(
      4
    )}&z=${viewport.zoom.toFixed(1)}&mode=${safetyMode}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const showFallback2D = !webglSupported || lowBandwidthMode;

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-slate-950">
      {/* Top Floating Search, Time-of-Day Filter & Safety Mode Bar */}
      <div className="pointer-events-none fixed top-0 inset-x-0 z-30 flex flex-col gap-2 p-3 pt-[calc(0.75rem+var(--safe-top))] md:flex-row md:items-center md:justify-between">
        <div className="pointer-events-auto flex items-center gap-2 w-full md:max-w-xl">
          <Link
            href="/creator"
            className="flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-3 shadow-lg backdrop-blur"
            title={CREATOR_CONFIG.attributionText}
          >
            <Shield className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            <span className="hidden sm:flex flex-col leading-none">
              <span className="text-sm font-bold">{APP_CONFIG.name}</span>
              <span className="text-[9px] font-semibold text-teal-700 dark:text-teal-400">
                By {CREATOR_CONFIG.name}
              </span>
            </span>
          </Link>

          <div className="relative flex-1">
            <label htmlFor="india-location-search" className="sr-only">
              {dict.messages.searchPlaceholder}
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              id="india-location-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
              placeholder={dict.messages.searchPlaceholder}
              className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 pl-10 pr-4 text-sm shadow-lg backdrop-blur focus:outline-2 focus:outline-teal-600"
            />
            {searchOpen && searchResults.length > 0 && (
              <ul
                role="listbox"
                className="absolute left-0 right-0 top-12 z-40 max-h-72 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-2xl"
              >
                {searchResults.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectCandidate(item)}
                      className="flex w-full flex-col rounded-xl px-3 py-2 text-left hover:bg-[var(--surface-muted)] min-h-[44px] cursor-pointer"
                    >
                      <span className="text-sm font-semibold">{item.label}</span>
                      <span className="text-[11px] text-[var(--text-muted)]">{item.sublabel}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Safety Mode + Time-of-Day Pill Bar */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <div
            role="group"
            aria-label="Safety analysis mode"
            className="inline-flex rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-1 shadow-lg backdrop-blur"
          >
            <button
              type="button"
              onClick={() => setSafetyMode("womens_safety")}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-semibold min-h-[36px] whitespace-nowrap cursor-pointer",
                safetyMode === "womens_safety"
                  ? "bg-teal-700 text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              )}
            >
              {dict.safetyModes.womens_safety}
            </button>
            <button
              type="button"
              onClick={() => setSafetyMode("general_public_safety")}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-semibold min-h-[36px] whitespace-nowrap cursor-pointer",
                safetyMode === "general_public_safety"
                  ? "bg-teal-700 text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              )}
            >
              {dict.safetyModes.general_public_safety}
            </button>
          </div>

          <div
            role="group"
            aria-label="Check street readiness for time of day"
            className="inline-flex items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-1 shadow-lg backdrop-blur"
          >
            <Clock className="mx-1.5 h-3.5 w-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
            {(
              [
                { id: "now", label: "Now" },
                { id: "day", label: "Day" },
                { id: "evening", label: "Eve" },
                { id: "night", label: "Night" },
              ] as Array<{ id: TimeFilterMode; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeFilter(t.id)}
                className={cn(
                  "rounded-xl px-2.5 py-1.5 text-[11px] font-semibold min-h-[36px] cursor-pointer",
                  timeFilter === t.id
                    ? "bg-slate-900 text-white dark:bg-teal-600"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link
            href="/statistics"
            className="hidden lg:inline-flex items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 px-3 h-11 text-xs font-semibold shadow-lg backdrop-blur hover:bg-[var(--surface-muted)]"
          >
            {dict.nav.statistics}
          </Link>
        </div>
      </div>

      {/* Helpful Street Zoom Hint Banner */}
      {!showFallback2D && mapReady && viewport.zoom < 13 && !inspectData && (
        <div className="pointer-events-auto fixed top-28 md:top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-3.5 py-1.5 text-[11px] font-medium shadow-md backdrop-blur">
          <span>Tap any street, city, or click</span>
          <button
            type="button"
            onClick={handleLocateMe}
            className="font-bold text-teal-700 underline dark:text-teal-400 cursor-pointer"
          >
            Use My Location
          </button>
          <span className="hidden sm:inline">to check street lighting &amp; safe hours</span>
        </div>
      )}

      {/* Main Map Canvas OR WebGL/Low-Bandwidth 2D Fallback */}
      {showFallback2D ? (
        <div className="h-full w-full overflow-y-auto bg-[var(--bg)] px-4 pt-32 pb-24">
          <div className="mx-auto max-w-5xl space-y-4">
            <div className="rounded-2xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs">
              {dict.messages.webglFallback}
            </div>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {(viewportQuery.data?.states ?? []).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => inspectCoordinates(s.centroid_lat, s.centroid_lng)}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left hover:border-teal-600 min-h-[56px] cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-bold">{s.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {s.verified_incidents_total
                        ? `${s.verified_incidents_total.toLocaleString("en-IN")} verified cases`
                        : "Tap to inspect"}
                    </p>
                  </div>
                  <RiskBadge band={s.risk_band ?? "grey"} compact />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div ref={containerRef} className="h-full w-full" aria-label="Interactive safety map of India" />
          {!mapReady && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/90 text-white px-4 text-center">
              <Shield className="h-10 w-10 text-teal-400 animate-pulse" />
              <p className="text-base font-bold">{APP_CONFIG.fullTitle}</p>
              <p className="text-xs text-slate-300">{dict.messages.loadingMap}</p>
              <p className="max-w-md text-[11px] italic text-slate-300">
                &ldquo;{CREATOR_CONFIG.safetyMessage}&rdquo;
              </p>
              <p className="mt-1 text-xs font-bold text-teal-300">
                {CREATOR_CONFIG.attributionText}
              </p>
            </div>
          )}
        </>
      )}

      {/* Right-Side Map Controls */}
      {!showFallback2D && (
        <div className="fixed right-3 top-28 md:top-20 z-20 flex flex-col gap-2">
          <div className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 shadow-lg backdrop-blur">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label="Zoom in"
              className="flex h-11 w-11 items-center justify-center hover:bg-[var(--surface-muted)] border-b border-[var(--border)] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label="Zoom out"
              className="flex h-11 w-11 items-center justify-center hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleLocateMe}
            aria-label="Current location"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 shadow-lg backdrop-blur hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <LocateFixed className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setMapViewMode(mapViewMode === "2d" ? "3d" : "2d")}
            aria-label="Toggle 2D or 3D view"
            title="Toggle 2D / 3D"
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-2xl border shadow-lg backdrop-blur text-xs font-bold cursor-pointer",
              mapViewMode === "3d"
                ? "border-teal-600 bg-teal-700 text-white"
                : "border-[var(--border)] bg-[var(--surface)]/95 hover:bg-[var(--surface-muted)]"
            )}
          >
            <Box className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              mapRef.current?.easeTo({ bearing: 0, pitch: 0, duration: reducedMotion ? 0 : 400 })
            }
            aria-label="Reset map orientation"
            title="Reset North"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 shadow-lg backdrop-blur hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <Compass className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowLayerPanel((v) => !v)}
            aria-label="Map layers"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 shadow-lg backdrop-blur hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <Layers className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            aria-label="Map safety legend"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 shadow-lg backdrop-blur hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            aria-label="Copy shareable map link"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 shadow-lg backdrop-blur hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <Share2 className={cn("h-4 w-4", shareCopied && "text-teal-600")} />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className="hidden sm:flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 shadow-lg backdrop-blur hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() =>
              mapRef.current?.flyTo({
                center: APP_CONFIG.india.center,
                zoom: APP_CONFIG.india.defaultZoom,
                pitch: 0,
                bearing: 0,
              })
            }
            aria-label="Reset view to all India"
            title="All India View"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 shadow-lg backdrop-blur hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Layers Popover */}
      {showLayerPanel && (
        <div className="fixed right-16 top-40 z-30 w-64 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-3.5 text-xs shadow-2xl backdrop-blur space-y-2">
          <p className="font-bold">Map Overlays</p>
          <label className="flex items-center justify-between gap-2 min-h-[36px] cursor-pointer">
            <span>Street Readiness Lines (zoom ≥ 13)</span>
            <input
              type="checkbox"
              checked={showStreetsOverlay}
              onChange={() => toggleLayer("showStreetsOverlay")}
            />
          </label>
          <label className="flex items-center justify-between gap-2 min-h-[36px] cursor-pointer">
            <span>H3 Spatial Cells</span>
            <input
              type="checkbox"
              checked={showH3Overlay}
              onChange={() => toggleLayer("showH3Overlay")}
            />
          </label>
          <label className="flex items-center justify-between gap-2 min-h-[36px] cursor-pointer">
            <span>Crime Density Heatmap</span>
            <input
              type="checkbox"
              checked={showHeatmap}
              onChange={() => toggleLayer("showHeatmap")}
            />
          </label>
          <p className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border)]">
            Green streets = lit/main roads; Amber = residential/untagged lighting; Orange = unlit (`lit=no`) or service lanes.
          </p>
        </div>
      )}

      {/* Legend Popover */}
      {showLegend && (
        <div className="fixed right-16 top-52 z-30 w-72 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-3.5 text-xs shadow-2xl backdrop-blur space-y-2">
          <p className="font-bold">Safety Classification Legend</p>
          <div className="flex flex-col gap-1.5">
            {(["green", "yellow", "orange", "red", "grey"] as RiskBand[]).map((b) => (
              <RiskBadge key={b} band={b} />
            ))}
          </div>
          <p className="text-[10px] text-[var(--text-muted)] pt-1">
            Regional markers show verified NCRB state/city statistics; zoomed street lines show live OpenStreetMap lighting &amp; road readiness.
          </p>
        </div>
      )}

      {buildingNote && (
        <div className="fixed left-4 top-20 z-20 max-w-xs rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 text-[11px] shadow-lg backdrop-blur">
          {buildingNote}
        </div>
      )}

      {/* Map Attribution & Highlighted Creator Badge */}
      <div className="pointer-events-auto fixed bottom-16 left-3 md:bottom-3 md:left-auto md:right-40 z-20 hidden sm:flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 px-2.5 py-1 text-[10px] text-[var(--text-muted)] backdrop-blur">
        <Info className="h-3 w-3 shrink-0" />
        <span>{APP_CONFIG.map.attribution}</span>
        <span>•</span>
        <Link href="/creator" className="font-bold text-teal-700 underline dark:text-teal-400">
          {CREATOR_CONFIG.attributionText}
        </Link>
      </div>

      {/* Collapsible Women-First Location Safety Sheet */}
      <LocationSafetySheet
        data={inspectData}
        loading={inspectLoading}
        error={inspectError}
        activeMode={safetyMode}
        timeFilter={timeFilter}
        onClose={() => {
          setInspectData(null);
          setInspectError(null);
          setSelectedCoords(null);
        }}
      />
    </div>
  );
}
