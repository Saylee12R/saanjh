"use client";

import React, { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoRouteResponseDto, HeritageItemDto } from "@/types/api";

export interface HeritageMapProps {
  items: HeritageItemDto[];
  selectedSlug?: string;
  route?: GeoRouteResponseDto | null;
  routeStopSlugs?: string[];
  heightClassName?: string;
  onSelectItem?: (item: HeritageItemDto) => void;
}

const DEFAULT_STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
  "https://tiles.openfreemap.org/styles/liberty";

const INDIA_CENTER: [number, number] = [78.9629, 21.5937];
const ROUTE_SOURCE_ID = "saanjh-route-source";
const ROUTE_LAYER_ID = "saanjh-route-layer";

function buildPopupElement(item: HeritageItemDto): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "p-1 max-w-[220px] font-sans";

  const title = document.createElement("div");
  title.className = "font-serif font-semibold text-sm text-[#1F1F1F]";
  title.textContent = item.title;
  wrapper.appendChild(title);

  const meta = document.createElement("div");
  meta.className = "text-xs text-[#6D6D6D] mt-0.5";
  meta.textContent = `${item.region}, ${item.state} • ${item.category}`;
  wrapper.appendChild(meta);

  if (item.isUnesco) {
    const unesco = document.createElement("span");
    unesco.className =
      "inline-block mt-1.5 rounded-full bg-[#C68A52]/20 text-[#8A5A44] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider";
    unesco.textContent = "UNESCO";
    wrapper.appendChild(unesco);
  }

  const linkRow = document.createElement("div");
  linkRow.className = "mt-2";
  const link = document.createElement("a");
  link.href = `/heritage/${item.slug}`;
  link.className =
    "text-xs font-medium text-[#8A5A44] hover:underline inline-block";
  link.textContent = "View destination →";
  linkRow.appendChild(link);
  wrapper.appendChild(linkRow);

  return wrapper;
}

export default function HeritageMap({
  items,
  selectedSlug,
  route,
  routeStopSlugs = [],
  heightClassName = "h-[460px]",
  onSelectItem,
}: HeritageMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DEFAULT_STYLE_URL,
      center: INDIA_CENTER,
      zoom: 4.3,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl(), "top-right");
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    const mappableItems = items.filter(
      (item) =>
        typeof item.latitude === "number" && typeof item.longitude === "number"
    );

    const bounds = new maplibregl.LngLatBounds();

    mappableItems.forEach((item) => {
      const lngLat: [number, number] = [item.longitude!, item.latitude!];
      bounds.extend(lngLat);

      const stopOrderIndex = routeStopSlugs.indexOf(item.slug);
      const isSelected = item.slug === selectedSlug;

      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", item.title);
      el.className = [
        "flex items-center justify-center rounded-full border-2 shadow-md transition-transform hover:scale-110 cursor-pointer",
        stopOrderIndex >= 0
          ? "h-7 w-7 bg-[#1F1F1F] text-white border-[#C68A52] text-xs font-bold"
          : isSelected
            ? "h-6 w-6 bg-[#C68A52] border-white scale-110"
            : item.isUnesco
              ? "h-5 w-5 bg-[#8A5A44] border-[#C68A52]"
              : "h-4 w-4 bg-[#8A5A44] border-white",
      ].join(" ");

      if (stopOrderIndex >= 0) {
        el.textContent = String(stopOrderIndex + 1);
      }

      if (onSelectItem) {
        el.addEventListener("click", () => onSelectItem(item));
      }

      const popup = new maplibregl.Popup({ offset: 18 }).setDOMContent(
        buildPopupElement(item)
      );

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat(lngLat)
        .setPopup(popup)
        .addTo(map);

      if (isSelected) {
        marker.togglePopup();
      }

      markersRef.current.push(marker);
    });

    const syncRouteLayer = () => {
      if (map.getLayer(ROUTE_LAYER_ID)) {
        map.removeLayer(ROUTE_LAYER_ID);
      }
      if (map.getSource(ROUTE_SOURCE_ID)) {
        map.removeSource(ROUTE_SOURCE_ID);
      }

      if (route && route.geometry.coordinates.length >= 2) {
        map.addSource(ROUTE_SOURCE_ID, {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: route.geometry,
          },
        });

        map.addLayer({
          id: ROUTE_LAYER_ID,
          type: "line",
          source: ROUTE_SOURCE_ID,
          layout: {
            "line-join": "round",
            "line-cap": "round",
          },
          paint: {
            "line-color": "#8A5A44",
            "line-width": 4,
            "line-opacity": 0.85,
            ...(route.isApproximate && { "line-dasharray": [2, 2] }),
          },
        });

        route.geometry.coordinates.forEach((coord) => bounds.extend(coord));
      }
    };

    if (map.isStyleLoaded()) {
      syncRouteLayer();
    } else {
      map.once("load", syncRouteLayer);
    }

    if (mappableItems.length === 1 && !route) {
      map.flyTo({
        center: [mappableItems[0].longitude!, mappableItems[0].latitude!],
        zoom: 10,
        duration: 700,
      });
    } else if (mappableItems.length > 1 || (route && route.geometry.coordinates.length >= 2)) {
      map.fitBounds(bounds, { padding: 56, maxZoom: 12, duration: 700 });
    }
  }, [items, selectedSlug, route, routeStopSlugs, onSelectItem]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-3xl border border-brand-border/70 bg-[#EFE9DF] ${heightClassName}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-[10px] font-medium text-brand-secondary shadow-sm backdrop-blur">
        © OpenStreetMap contributors • OpenFreeMap
      </div>
    </div>
  );
}
