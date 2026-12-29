"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Save,
  Crosshair,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  MapPin,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { DepartmentBadge } from "@/components/DepartmentBadge";
import { offsetCoordinate } from "@/lib/geofence";
import type { MapMemberPin } from "@/components/GeofenceMap";

const GeofenceMap = dynamic(
  () => import("@/components/GeofenceMap").then((m) => m.GeofenceMap),
  { ssr: false }
);

interface LiveMemberRow {
  id: string;
  name: string;
  studentId: string;
  department: string;
  role: string;
  lastLat: number | null;
  lastLng: number | null;
  lastDistanceM: number | null;
  isInsideZone: boolean;
  currentAttendance: {
    id: string;
    status: string;
  } | null;
}

export default function HeadMapPage() {
  const { user, refresh } = useAuth();
  const [name, setName] = useState("Main Auditorium & Rehearsal Wing");
  const [building, setBuilding] = useState("Cultural Block B — 2nd Floor Hall");
  const [campus, setCampus] = useState("Central College Campus");
  const [latitude, setLatitude] = useState(19.07609);
  const [longitude, setLongitude] = useState(72.877426);
  const [radiusMeters, setRadiusMeters] = useState(75);
  const [autoLogoutEnabled, setAutoLogoutEnabled] = useState(true);
  const [graceSeconds, setGraceSeconds] = useState(10);
  const [members, setMembers] = useState<LiveMemberRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    const [areaRes, membersRes] = await Promise.all([
      fetch("/api/area", { cache: "no-store" }),
      fetch("/api/members", { cache: "no-store" }),
    ]);
    if (areaRes.ok) {
      const { area } = await areaRes.json();
      setName(area.name);
      setBuilding(area.building);
      setCampus(area.campus);
      setLatitude(area.latitude);
      setLongitude(area.longitude);
      setRadiusMeters(area.radiusMeters);
      setAutoLogoutEnabled(area.autoLogoutEnabled);
      setGraceSeconds(area.graceSeconds);
    }
    if (membersRes.ok) {
      const json = await membersRes.json();
      setMembers(
        (json.members ?? []).filter((m: LiveMemberRow) => m.role === "MEMBER")
      );
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/area", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          building,
          campus,
          latitude: Number(latitude),
          longitude: Number(longitude),
          radiusMeters: Number(radiusMeters),
          autoLogoutEnabled,
          graceSeconds: Number(graceSeconds),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error || "Failed to save area." });
      } else {
        setFeedback({
          type: "ok",
          text: `Saved practice zone "${json.area.name}" (${json.area.radiusMeters}m radius). Member distances recalculated.`,
        });
        await Promise.all([loadData(), refresh()]);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleUseCurrentGps() {
    if (!navigator.geolocation) {
      setFeedback({ type: "err", text: "Geolocation is not supported here." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setFeedback({
          type: "ok",
          text: "Pinned building center to your current GPS! Click Save Area to apply.",
        });
      },
      () =>
        setFeedback({
          type: "err",
          text: "Could not access browser GPS. Click on the map or enter coordinates manually.",
        }),
      { enableHighAccuracy: true }
    );
  }

  async function simulateMemberMove(m: LiveMemberRow, moveOutside: boolean) {
    const pos = moveOutside
      ? offsetCoordinate(latitude, longitude, radiusMeters + 55, 35)
      : offsetCoordinate(latitude, longitude, 14, -12);

    const res = await fetch("/api/attendance/location-ping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: m.id,
        lat: pos.lat,
        lng: pos.lng,
        isSimulated: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: json.error || "Ping failed." });
      return;
    }
    if (json.autoLoggedOut) {
      setFeedback({
        type: "warn",
        text: `${m.name} moved outside building (${json.distanceMeters}m > ${radiusMeters}m) and was AUTO-LOGGED OUT!`,
      });
    } else {
      setFeedback({
        type: "ok",
        text: `${m.name} moved ${moveOutside ? "outside" : "inside"} practice area (${json.distanceMeters}m).`,
      });
    }
    await loadData();
  }

  if (user && user.role !== "HEAD") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-900">
        Only Theater Club Heads can edit Practice Area Mapping.
      </div>
    );
  }

  const pins: MapMemberPin[] = members.map((m) => ({
    id: m.id,
    name: m.name,
    studentId: m.studentId,
    department: m.department,
    lat: m.lastLat,
    lng: m.lastLng,
    distanceMeters: m.lastDistanceM,
    isInsideZone: m.isInsideZone,
    status: m.currentAttendance?.status ?? "ABSENT",
  }));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#16161b]">
          Area Map
        </h1>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : feedback.type === "warn"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Map */}
        <div className="lg:col-span-8 space-y-4">
          <GeofenceMap
            centerLat={latitude}
            centerLng={longitude}
            radiusMeters={radiusMeters}
            buildingLabel={name}
            members={pins}
            editable={true}
            onCenterChange={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
            }}
            height="460px"
          />

          {/* Live Member Geofence Simulation Table */}
          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-4">
            <h2 className="text-sm font-bold text-[#16161b]">
              Live Zone Tracker
            </h2>
            <div className="mt-4 divide-y divide-[#efede7]">
              {members.map((m) => {
                const isPresent = m.currentAttendance?.status === "CHECKED_IN";
                return (
                  <div
                    key={m.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#16161b]">
                          {m.name}
                        </span>
                        <DepartmentBadge department={m.department} size="xs" />
                        {isPresent && (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            CHECKED IN
                          </span>
                        )}
                        {m.currentAttendance?.status === "AUTO_LOGGED_OUT" && (
                          <span className="rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold text-red-800">
                            AUTO-LOGGED OUT
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5c5b63]">
                        Distance: <strong>{m.lastDistanceM ?? "—"}m</strong>{" "}
                        <span
                          className={
                            m.isInsideZone ? "text-emerald-700" : "text-red-700"
                          }
                        >
                          ({m.isInsideZone ? "Inside zone" : "Outside zone"})
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => simulateMemberMove(m, false)}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        Move Inside
                      </button>
                      <button
                        type="button"
                        onClick={() => simulateMemberMove(m, true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
                      >
                        <LogOut className="h-3 w-3" />
                        Move Outside
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Config Panel */}
        <form
          onSubmit={handleSave}
          className="h-fit space-y-4 rounded-2xl border border-[#e5e1d8] bg-white p-5 lg:col-span-4"
        >
          <div className="flex items-center gap-2 border-b border-[#e5e1d8] pb-3">
            <MapPin className="h-5 w-5 text-[#b42318]" />
            <h2 className="text-base font-bold text-[#16161b]">
              Building Geofence Settings
            </h2>
          </div>

          <button
            type="button"
            onClick={handleUseCurrentGps}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#16161b] bg-[#f7f6f2] px-3 py-2.5 text-xs font-semibold text-[#16161b] hover:bg-stone-200/80 cursor-pointer"
          >
            <Crosshair className="h-4 w-4 text-[#b42318]" />
            Pin to My Current GPS Location
          </button>

          <div>
            <label className="block text-xs font-medium text-[#5c5b63]">
              Practice Area Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6d1c6] px-3.5 py-2 text-sm outline-none focus:border-[#16161b]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5c5b63]">
              Building / Floor Label
            </label>
            <input
              type="text"
              required
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6d1c6] px-3.5 py-2 text-sm outline-none focus:border-[#16161b]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5c5b63]">
              College Campus
            </label>
            <input
              type="text"
              value={campus}
              onChange={(e) => setCampus(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6d1c6] px-3.5 py-2 text-sm outline-none focus:border-[#16161b]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5c5b63]">
                Latitude
              </label>
              <input
                type="number"
                step="0.000001"
                required
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#d6d1c6] px-3 py-2 text-xs font-mono outline-none focus:border-[#16161b]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5c5b63]">
                Longitude
              </label>
              <input
                type="number"
                step="0.000001"
                required
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#d6d1c6] px-3 py-2 text-xs font-mono outline-none focus:border-[#16161b]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-[#5c5b63]">Allowed Radius</span>
              <span className="font-mono font-bold text-[#b42318]">
                {radiusMeters} meters
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={500}
              step={5}
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(Number(e.target.value))}
              className="mt-2 w-full accent-[#b42318]"
            />
            <div className="flex justify-between text-[10px] text-[#8b8980]">
              <span>20m (Room)</span>
              <span>150m (Wing)</span>
              <span>500m (Campus)</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#e5e1d8] bg-[#f7f6f2] p-3.5 space-y-2.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoLogoutEnabled}
                onChange={(e) => setAutoLogoutEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#b42318]"
              />
              <div>
                <div className="text-xs font-bold text-[#16161b]">
                  Auto-Logout on Exit
                </div>
                <div className="text-[11px] text-[#5c5b63]">
                  Automatically logs members out when their GPS exits the
                  building radius.
                </div>
              </div>
            </label>

            <div>
              <label className="block text-[11px] font-medium text-[#5c5b63]">
                GPS Grace Period (seconds)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={graceSeconds}
                onChange={(e) => setGraceSeconds(Number(e.target.value))}
                className="mt-1 w-24 rounded-lg border border-[#d6d1c6] bg-white px-2.5 py-1 text-xs font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#b42318] px-4 py-3 text-sm font-semibold text-white hover:bg-[#912018] cursor-pointer disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving Zone..." : "Save Practice Area"}
          </button>
        </form>
      </div>
    </div>
  );
}
