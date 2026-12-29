"use client";

import React, { useEffect, useRef, useState } from "react";
import type * as LeafletNS from "leaflet";
import { Crosshair, Radar, Map as MapIcon } from "lucide-react";
import { getDepartmentMeta } from "@/lib/departments";

export interface MapMemberPin {
  id: string;
  name: string;
  studentId: string;
  department: string;
  lat: number | null;
  lng: number | null;
  distanceMeters: number | null;
  isInsideZone: boolean;
  status: string; // CHECKED_IN | CHECKED_OUT | AUTO_LOGGED_OUT | ABSENT
}

interface GeofenceMapProps {
  centerLat: number;
  centerLng: number;
  radiusMeters: number;
  members?: MapMemberPin[];
  editable?: boolean;
  onCenterChange?: (lat: number, lng: number) => void;
  height?: string;
  buildingLabel?: string;
}

export function GeofenceMap({
  centerLat,
  centerLng,
  radiusMeters,
  members = [],
  editable = false,
  onCenterChange,
  height = "420px",
  buildingLabel = "Practice Area Center",
}: GeofenceMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const circleRef = useRef<LeafletNS.Circle | null>(null);
  const centerMarkerRef = useRef<LeafletNS.CircleMarker | null>(null);
  const membersLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const onCenterChangeRef = useRef(onCenterChange);

  const [viewMode, setViewMode] = useState<"MAP" | "RADAR">("MAP");

  useEffect(() => {
    onCenterChangeRef.current = onCenterChange;
  }, [onCenterChange]);

  // Initialize Leaflet map once when in MAP mode
  useEffect(() => {
    if (viewMode !== "MAP" || !containerRef.current) return;
    let cancelled = false;

    async function init() {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current || mapRef.current) return;
      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [centerLat, centerLng],
        zoom: 17,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 20,
      }).addTo(map);

      const circle = L.circle([centerLat, centerLng], {
        radius: radiusMeters,
        color: "#b42318",
        weight: 2.5,
        fillColor: "#b42318",
        fillOpacity: 0.14,
        dashArray: "6 5",
      }).addTo(map);

      const centerMarker = L.circleMarker([centerLat, centerLng], {
        radius: 9,
        color: "#ffffff",
        weight: 3,
        fillColor: "#16161b",
        fillOpacity: 1,
      })
        .addTo(map)
        .bindPopup(
          `<div style="font-family:sans-serif;font-size:12px;"><strong>${buildingLabel}</strong><br/>Radius: ${radiusMeters}m</div>`
        );

      const membersLayer = L.layerGroup().addTo(map);

      if (editable) {
        map.on("click", (e: LeafletNS.LeafletMouseEvent) => {
          onCenterChangeRef.current?.(
            Number(e.latlng.lat.toFixed(6)),
            Number(e.latlng.lng.toFixed(6))
          );
        });
      }

      mapRef.current = map;
      circleRef.current = circle;
      centerMarkerRef.current = centerMarker;
      membersLayerRef.current = membersLayer;

      // Render member pins immediately
      syncPins(L, membersLayer, members);

      // Force crisp layout calculation
      setTimeout(() => {
        map.invalidateSize();
      }, 100);
    }

    init();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        circleRef.current = null;
        centerMarkerRef.current = null;
        membersLayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, editable]);

  // Sync center and radius changes
  useEffect(() => {
    const map = mapRef.current;
    const circle = circleRef.current;
    const centerMarker = centerMarkerRef.current;
    if (!map || !circle || !centerMarker) return;

    circle.setLatLng([centerLat, centerLng]);
    circle.setRadius(radiusMeters);
    centerMarker.setLatLng([centerLat, centerLng]);
    centerMarker.setPopupContent(
      `<div style="font-family:sans-serif;font-size:12px;"><strong>${buildingLabel}</strong><br/>Radius: ${radiusMeters}m<br/>${centerLat.toFixed(5)}, ${centerLng.toFixed(5)}</div>`
    );
    map.panTo([centerLat, centerLng], { animate: true });
  }, [centerLat, centerLng, radiusMeters, buildingLabel]);

  // Sync member pins
  useEffect(() => {
    const L = leafletRef.current;
    const layer = membersLayerRef.current;
    if (!L || !layer) return;
    syncPins(L, layer, members);
  }, [members]);

  function syncPins(
    L: typeof LeafletNS,
    layer: LeafletNS.LayerGroup,
    pins: MapMemberPin[]
  ) {
    layer.clearLayers();
    for (const m of pins) {
      if (m.lat === null || m.lng === null) continue;
      const meta = getDepartmentMeta(m.department);
      const pinColor =
        m.status === "CHECKED_IN"
          ? "#059669"
          : m.status === "AUTO_LOGGED_OUT" || !m.isInsideZone
          ? "#dc2626"
          : "#64748b";

      const marker = L.circleMarker([m.lat, m.lng], {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: pinColor,
        fillOpacity: 0.95,
      });

      const statusLabel =
        m.status === "CHECKED_IN"
          ? "Present (In Hall)"
          : m.status === "AUTO_LOGGED_OUT"
          ? "Auto-Exited Area"
          : m.status === "CHECKED_OUT"
          ? "Logged Out"
          : "Not Checked In";

      marker.bindPopup(
        `<div style="font-family:sans-serif;font-size:12px;line-height:1.4;">
          <strong>${m.name}</strong> <span style="color:#666">(${m.studentId})</span><br/>
          Role: <strong style="color:${meta.accentHex}">${meta.label}</strong><br/>
          Status: <strong>${statusLabel}</strong><br/>
          Distance: ${m.distanceMeters ?? "—"}m (${m.isInsideZone ? "Inside" : "Outside"})
        </div>`
      );
      marker.addTo(layer);
    }
  }

  // Radar view math (works 100% offline with zero external map tiles!)
  const maxViewMeters = Math.max(radiusMeters * 2.1, 140);
  const toOffsetPx = (lat: number, lng: number) => {
    const R = 6371000;
    const dyMeters = ((lat - centerLat) * Math.PI * R) / 180;
    const dxMeters =
      ((lng - centerLng) *
        Math.PI *
        R *
        Math.cos((centerLat * Math.PI) / 180)) /
      180;
    const scale = 155 / maxViewMeters;
    const clampedX = Math.max(-175, Math.min(175, dxMeters * scale));
    const clampedY = Math.max(-175, Math.min(175, -dyMeters * scale));
    return { x: 200 + clampedX, y: 200 + clampedY };
  };
  const zoneRadiusPx = Math.min(165, (radiusMeters / maxViewMeters) * 155);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#e5e1d8] bg-[#efede7]">
      {/* Mode switcher */}
      <div className="absolute right-3 top-3 z-[400] flex items-center gap-1 rounded-xl border border-[#e5e1d8] bg-white/95 p-1 shadow-sm backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setViewMode("MAP")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            viewMode === "MAP"
              ? "bg-[#16161b] text-white"
              : "text-[#5c5b63] hover:bg-stone-100"
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
          Live Map
        </button>
        <button
          type="button"
          onClick={() => setViewMode("RADAR")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
            viewMode === "RADAR"
              ? "bg-[#16161b] text-white"
              : "text-[#5c5b63] hover:bg-stone-100"
          }`}
        >
          <Radar className="h-3.5 w-3.5" />
          Zone Radar
        </button>
      </div>

      {viewMode === "MAP" ? (
        <div ref={containerRef} style={{ height, width: "100%" }} />
      ) : (
        <div
          style={{ height }}
          className="flex flex-col items-center justify-center bg-[#16161b] text-white p-4"
        >
          <svg
            viewBox="0 0 400 400"
            className="h-full max-h-[370px] w-full max-w-[370px]"
          >
            {/* Concentric distance rings */}
            <circle
              cx="200"
              cy="200"
              r="165"
              fill="none"
              stroke="#2d2d37"
              strokeWidth="1"
            />
            <circle
              cx="200"
              cy="200"
              r="110"
              fill="none"
              stroke="#2d2d37"
              strokeWidth="1"
            />
            <circle
              cx="200"
              cy="200"
              r="55"
              fill="none"
              stroke="#2d2d37"
              strokeWidth="1"
            />
            <line
              x1="200"
              y1="25"
              x2="200"
              y2="375"
              stroke="#26262f"
              strokeWidth="1"
            />
            <line
              x1="25"
              y1="200"
              x2="375"
              y2="200"
              stroke="#26262f"
              strokeWidth="1"
            />

            {/* Geofence boundary */}
            <circle
              cx="200"
              cy="200"
              r={zoneRadiusPx}
              fill="rgba(16, 185, 129, 0.14)"
              stroke="#10b981"
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
            <text
              x="200"
              y={Math.max(18, 200 - zoneRadiusPx - 6)}
              textAnchor="middle"
              fill="#6ee7b7"
              fontSize="11"
              fontWeight="600"
            >
              {radiusMeters}m Practice Boundary
            </text>

            {/* Building Center */}
            <circle cx="200" cy="200" r="8" fill="#fbbf24" stroke="#16161b" strokeWidth="2.5" />

            {/* Member Pins */}
            {members.map((m) => {
              if (m.lat === null || m.lng === null) return null;
              const pt = toOffsetPx(m.lat, m.lng);
              const fill =
                m.status === "CHECKED_IN"
                  ? "#10b981"
                  : m.status === "AUTO_LOGGED_OUT" || !m.isInsideZone
                  ? "#ef4444"
                  : "#94a3b8";
              const shortName = m.name.split(" ")[0];
              return (
                <g key={m.id}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="6"
                    fill={fill}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 10}
                    textAnchor="middle"
                    fill="#f5f5f4"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {shortName}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e1d8] bg-white px-4 py-2.5 text-xs text-[#5c5b63]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Present (Inside)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            Outside / Auto-Exited
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
            Logged Out / Idle
          </span>
        </div>
        {editable && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16161b]">
            <Crosshair className="h-3.5 w-3.5 text-[#b42318]" />
            Click anywhere on Live Map to move building pin
          </span>
        )}
      </div>
    </div>
  );
}
