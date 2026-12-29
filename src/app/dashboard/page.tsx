"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Users,
  UserCheck,
  LogOut,
  AlertTriangle,
  ScanLine,
  MapPin,
  Play,
  Square,
  QrCode,
  Navigation,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { DepartmentBadge } from "@/components/DepartmentBadge";
import {
  formatAttendanceStatus,
  formatCheckoutReason,
  formatDuration,
} from "@/lib/departments";
import { offsetCoordinate } from "@/lib/geofence";
import type { MapMemberPin } from "@/components/GeofenceMap";

const GeofenceMap = dynamic(
  () => import("@/components/GeofenceMap").then((m) => m.GeofenceMap),
  { ssr: false }
);

interface FeedEvent {
  id: string;
  eventType: string;
  distanceMeters: number | null;
  isInside: boolean;
  detail: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    department: string;
    studentId: string;
  };
}

interface DashboardData {
  role: "HEAD" | "MEMBER";
  activeArea: {
    id: string;
    name: string;
    building: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
    autoLogoutEnabled: boolean;
  } | null;
  activeSession: {
    id: string;
    title: string;
    date: string;
    startTime: string;
    notes: string | null;
    status: string;
  } | null;
  stats: Record<string, number>;
  departmentBreakdown?: {
    key: string;
    label: string;
    accentHex: string;
    total: number;
    present: number;
    autoLoggedOut: number;
  }[];
  liveMembers?: {
    id: string;
    name: string;
    studentId: string;
    department: string;
    lastLat: number | null;
    lastLng: number | null;
    lastDistanceM: number | null;
    isInsideZone: boolean;
    currentStatus: string;
    currentAttendanceId: string | null;
  }[];
  checkInNotifications?: FeedEvent[];
  checkOutNotifications?: FeedEvent[];
  currentAttendance?: {
    id: string;
    status: string;
    checkInAt: string;
    checkInDistanceM: number;
    checkOutAt: string | null;
    checkOutDistanceM: number | null;
    checkOutReason: string | null;
    durationMins: number | null;
  } | null;
  history?: {
    id: string;
    status: string;
    checkInAt: string;
    checkInDistanceM: number;
    checkOutAt: string | null;
    checkOutReason: string | null;
    durationMins: number | null;
    session: {
      id: string;
      title: string;
      date: string;
      startTime: string;
      status: string;
    };
  }[];
}

export default function DashboardPage() {
  const { user, loading: authLoading, refresh: refreshAuth } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "warn";
    text: string;
  } | null>(null);
  const [newSessionTitle, setNewSessionTitle] = useState("");
  const [showNewSession, setShowNewSession] = useState(false);
  const [busy, setBusy] = useState(false);
  const [qrPreview, setQrPreview] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as DashboardData;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      loadDashboard();
      if (user.role === "MEMBER") {
        fetch("/api/qr/me")
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => j?.dataUrl && setQrPreview(j.dataUrl))
          .catch(() => {});
      }
    }
  }, [authLoading, user, loadDashboard]);

  function showToast(type: "success" | "error" | "warn", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }

  async function handleStartSession(e: React.FormEvent) {
    e.preventDefault();
    if (!newSessionTitle.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newSessionTitle.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("error", json.error || "Failed.");
      } else {
        setNewSessionTitle("");
        setShowNewSession(false);
        showToast("success", "Session started.");
        await Promise.all([loadDashboard(), refreshAuth()]);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCloseSession() {
    if (!data?.activeSession) return;
    if (!window.confirm("End session and log out all present members?")) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/sessions/${data.activeSession.id}/close`,
        { method: "POST" }
      );
      const json = await res.json();
      if (!res.ok) {
        showToast("error", json.error || "Failed.");
      } else {
        showToast("success", `Closed (${json.checkedOutCount} logged out).`);
        await Promise.all([loadDashboard(), refreshAuth()]);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkLogout() {
    if (!data?.activeSession) return;
    setBusy(true);
    try {
      const res = await fetch("/api/attendance/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bulkAll: true,
          sessionId: data.activeSession.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("error", json.error || "Failed.");
      } else {
        showToast("success", json.message || "All logged out.");
        await Promise.all([loadDashboard(), refreshAuth()]);
      }
    } finally {
      setBusy(false);
    }
  }

  async function sendLocationPing(
    lat: number,
    lng: number,
    isSimulated: boolean
  ) {
    setBusy(true);
    try {
      const res = await fetch("/api/attendance/location-ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat, lng, isSimulated }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("error", json.error || "GPS error.");
        return;
      }
      if (json.autoLoggedOut) {
        showToast("warn", `Auto-logged out (${json.distanceMeters}m)`);
      } else if (json.isInside) {
        showToast("success", `Inside zone (${json.distanceMeters}m)`);
      } else {
        showToast("warn", `Outside zone (${json.distanceMeters}m)`);
      }
      await Promise.all([loadDashboard(), refreshAuth()]);
    } finally {
      setBusy(false);
    }
  }

  function handleRealGpsPing() {
    if (!navigator.geolocation) {
      showToast("error", "GPS unavailable.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        sendLocationPing(pos.coords.latitude, pos.coords.longitude, false),
      () => showToast("error", "Allow location permission."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  if (authLoading || loading) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-[#5c5b63]">
        Loading...
      </div>
    );
  }

  if (!user || !data) {
    return (
      <div className="mx-auto max-w-sm rounded-2xl border border-[#e5e1d8] bg-white p-6 text-center">
        <Link
          href="/login"
          className="inline-flex rounded-xl bg-[#16161b] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Login
        </Link>
      </div>
    );
  }

  // ================= HEAD COMMAND CENTER =================
  if (data.role === "HEAD") {
    const mapPins: MapMemberPin[] = (data.liveMembers ?? []).map((m) => ({
      id: m.id,
      name: m.name,
      studentId: m.studentId,
      department: m.department,
      lat: m.lastLat,
      lng: m.lastLng,
      distanceMeters: m.lastDistanceM,
      isInsideZone: m.isInsideZone,
      status: m.currentStatus,
    }));

    const checkIns = data.checkInNotifications ?? [];
    const checkOuts = data.checkOutNotifications ?? [];

    return (
      <div className="mx-auto max-w-7xl space-y-4 sm:space-y-5">
        {toast && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : toast.type === "warn"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-red-200 bg-red-50 text-red-900"
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold tracking-tight text-[#16161b] sm:text-2xl">
            Command Center
          </h1>
          <div className="flex items-center gap-2">
            <button
              onClick={loadDashboard}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d6d1c6] bg-white text-[#16161b] cursor-pointer"
              aria-label="Refresh"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <Link
              href="/head/scanner"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#b42318] px-3.5 text-xs font-semibold text-white"
            >
              <ScanLine className="h-4 w-4" />
              Scan
            </Link>
          </div>
        </div>

        {/* Session Bar */}
        <div className="rounded-2xl border border-[#e5e1d8] bg-white p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5c5b63]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    data.activeSession
                      ? "bg-emerald-500 animate-pulse"
                      : "bg-stone-400"
                  }`}
                />
                {data.activeSession ? "Live Session" : "No Session"}
              </div>
              <div className="mt-0.5 truncate text-sm font-bold text-[#16161b]">
                {data.activeSession ? data.activeSession.title : "Idle"}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {data.activeSession ? (
                <>
                  <button
                    onClick={handleBulkLogout}
                    disabled={busy || data.stats.presentNow === 0}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 disabled:opacity-50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Out All ({data.stats.presentNow})
                  </button>
                  <button
                    onClick={handleCloseSession}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5" />
                    End
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setShowNewSession((s) => !s)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start
                </button>
              )}
            </div>
          </div>

          {showNewSession && !data.activeSession && (
            <form
              onSubmit={handleStartSession}
              className="mt-3 flex gap-2 border-t border-[#e5e1d8] pt-3"
            >
              <input
                type="text"
                required
                value={newSessionTitle}
                onChange={(e) => setNewSessionTitle(e.target.value)}
                placeholder="Session title"
                className="flex-1 rounded-xl border border-[#d6d1c6] px-3 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#16161b] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Go
              </button>
            </form>
          )}
        </div>

        {/* KPI Strip (2x2 on mobile, 4 on desktop) */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-3.5 sm:p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5c5b63]">
              <span>Present</span>
              <UserCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700 sm:text-3xl">
              {data.stats.presentNow}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-3.5 sm:p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5c5b63]">
              <span>Auto-Exit</span>
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-red-700 sm:text-3xl">
              {data.stats.autoLoggedOutNow}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-3.5 sm:p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5c5b63]">
              <span>Logged Out</span>
              <LogOut className="h-4 w-4 text-stone-600" />
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#16161b] sm:text-3xl">
              {data.stats.checkedOutNow}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-3.5 sm:p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5c5b63]">
              <span>Members</span>
              <Users className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#16161b] sm:text-3xl">
              {data.stats.totalMembers}
            </div>
          </div>
        </div>

        {/* TWO COLUMNS: Check-In & Check-Out Notifications */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Check-In Column */}
          <div className="rounded-2xl border border-emerald-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                Check-Ins
              </div>
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {checkIns.length}
              </span>
            </div>
            <div className="max-h-72 divide-y divide-[#efede7] overflow-y-auto">
              {checkIns.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-[#8b8980]">
                  No check-ins yet
                </div>
              ) : (
                checkIns.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-[#16161b]">
                          {evt.user?.name ?? "Member"}
                        </span>
                        {evt.user && (
                          <DepartmentBadge
                            department={evt.user.department}
                            size="xs"
                            showIcon={false}
                          />
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-emerald-700 font-medium">
                        {evt.distanceMeters !== null
                          ? `${evt.distanceMeters}m`
                          : "Verified"}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[#8b8980]">
                      {new Date(evt.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Check-Out Column */}
          <div className="rounded-2xl border border-red-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-red-100 bg-red-50/70 px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-red-900">
                <ArrowUpRight className="h-4 w-4 text-red-600" />
                Check-Outs
              </div>
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {checkOuts.length}
              </span>
            </div>
            <div className="max-h-72 divide-y divide-[#efede7] overflow-y-auto">
              {checkOuts.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-[#8b8980]">
                  No check-outs yet
                </div>
              ) : (
                checkOuts.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-[#16161b]">
                          {evt.user?.name ?? "Member"}
                        </span>
                        {evt.user && (
                          <DepartmentBadge
                            department={evt.user.department}
                            size="xs"
                            showIcon={false}
                          />
                        )}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] font-medium ${
                          evt.eventType === "AUTO_LOGOUT" ||
                          evt.eventType === "REJECTED_OUTSIDE"
                            ? "text-red-700"
                            : "text-[#5c5b63]"
                        }`}
                      >
                        {evt.eventType === "AUTO_LOGOUT"
                          ? `Auto-Exit (${evt.distanceMeters ?? "—"}m)`
                          : evt.eventType === "REJECTED_OUTSIDE"
                          ? `Blocked (${evt.distanceMeters ?? "—"}m)`
                          : "Logged Out"}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[#8b8980]">
                      {new Date(evt.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Map + Role Counts */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#16161b]">Zone Map</h2>
              <Link
                href="/head/map"
                className="text-xs font-semibold text-[#b42318]"
              >
                Edit
              </Link>
            </div>
            {data.activeArea && (
              <GeofenceMap
                centerLat={data.activeArea.latitude}
                centerLng={data.activeArea.longitude}
                radiusMeters={data.activeArea.radiusMeters}
                buildingLabel={data.activeArea.name}
                members={mapPins}
                height="280px"
              />
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[#e5e1d8] bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#16161b]">By Role</h2>
              <Link
                href="/head/members"
                className="text-xs font-semibold text-[#b42318]"
              >
                Roster
              </Link>
            </div>
            <div className="mt-3 space-y-3">
              {(data.departmentBreakdown ?? []).map((dept) => {
                const pct =
                  dept.total > 0
                    ? Math.round((dept.present / dept.total) * 100)
                    : 0;
                return (
                  <div key={dept.key}>
                    <div className="flex items-center justify-between text-xs">
                      <DepartmentBadge department={dept.key} size="xs" />
                      <span className="font-bold tabular-nums text-[#16161b]">
                        {dept.present}/{dept.total}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: dept.accentHex,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ================= MEMBER APP HOME =================
  const statusInfo = data.currentAttendance
    ? formatAttendanceStatus(data.currentAttendance.status)
    : {
        label: "Not Checked In",
        classes: "bg-stone-100 text-stone-700 border-stone-200",
      };

  const simulateInside = () => {
    if (!data.activeArea) return;
    const p = offsetCoordinate(
      data.activeArea.latitude,
      data.activeArea.longitude,
      14,
      -10
    );
    sendLocationPing(p.lat, p.lng, true);
  };

  const simulateOutside = () => {
    if (!data.activeArea) return;
    const p = offsetCoordinate(
      data.activeArea.latitude,
      data.activeArea.longitude,
      data.activeArea.radiusMeters + 65,
      40
    );
    sendLocationPing(p.lat, p.lng, true);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {toast && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : toast.type === "warn"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Member Status Card */}
      <div className="rounded-3xl border border-[#e5e1d8] bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#16161b]">{user.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <DepartmentBadge department={user.department} size="xs" />
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusInfo.classes}`}
              >
                {statusInfo.label}
              </span>
            </div>
          </div>
          <span className="font-mono text-[11px] text-[#8b8980]">
            {user.studentId}
          </span>
        </div>

        {/* Compact Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#efede7] pt-4 text-center">
          <div>
            <div className="text-lg font-extrabold tabular-nums text-[#16161b]">
              {data.stats.attendanceRate}%
            </div>
            <div className="text-[10px] font-medium text-[#5c5b63]">Rate</div>
          </div>
          <div>
            <div className="text-lg font-extrabold tabular-nums text-[#16161b]">
              {data.stats.totalHours}h
            </div>
            <div className="text-[10px] font-medium text-[#5c5b63]">Hours</div>
          </div>
          <div>
            <div className="text-lg font-extrabold tabular-nums text-red-700">
              {data.stats.autoLogoutCount}
            </div>
            <div className="text-[10px] font-medium text-[#5c5b63]">Exits</div>
          </div>
        </div>
      </div>

      {/* Quick QR Preview */}
      <Link
        href="/member/qr"
        className="flex items-center gap-4 rounded-3xl border border-[#e5e1d8] bg-white p-4 active:scale-[0.99] transition"
      >
        {qrPreview ? (
          <img
            src={qrPreview}
            alt="QR"
            className="h-20 w-20 shrink-0 rounded-xl border border-[#e5e1d8] p-1 bg-white"
          />
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-stone-100">
            <QrCode className="h-8 w-8 text-[#16161b]" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-[#16161b]">My QR Pass</div>
          <div className="mt-0.5 truncate font-mono text-xs text-[#5c5b63]">
            {user.qrToken}
          </div>
          <div className="mt-1.5 text-xs font-semibold text-[#b42318]">
            Tap to open full badge →
          </div>
        </div>
      </Link>

      {/* GPS Zone Check */}
      <div className="rounded-3xl border border-[#e5e1d8] bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#16161b]">
            <MapPin className="h-4 w-4 text-[#b42318]" />
            Practice Zone
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              user.isInsideZone
                ? "bg-emerald-50 text-emerald-800"
                : "bg-red-50 text-red-800"
            }`}
          >
            {user.isInsideZone ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <XCircle className="h-3.5 w-3.5" />
            )}
            {user.isInsideZone ? "Inside" : "Outside"}{" "}
            {user.lastDistanceM !== null ? `· ${user.lastDistanceM}m` : ""}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={handleRealGpsPing}
            disabled={busy}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-[#16161b] px-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Navigation className="h-3.5 w-3.5 text-amber-400" />
            GPS
          </button>
          <button
            onClick={simulateInside}
            disabled={busy || !data.activeArea}
            className="flex min-h-[42px] items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-2 text-xs font-semibold text-emerald-800 cursor-pointer"
          >
            Test In
          </button>
          <button
            onClick={simulateOutside}
            disabled={busy || !data.activeArea}
            className="flex min-h-[42px] items-center justify-center rounded-xl border border-red-200 bg-red-50 px-2 text-xs font-semibold text-red-800 cursor-pointer"
          >
            Test Out
          </button>
        </div>
      </div>

      {/* Recent Sessions */}
      <div className="rounded-3xl border border-[#e5e1d8] bg-white p-4">
        <h2 className="text-sm font-bold text-[#16161b] px-1">Recent</h2>
        <div className="mt-2 divide-y divide-[#efede7]">
          {(data.history ?? []).length === 0 ? (
            <p className="py-6 text-center text-xs text-[#8b8980]">
              No records yet
            </p>
          ) : (
            (data.history ?? []).map((row) => {
              const st = formatAttendanceStatus(row.status);
              return (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-2 py-2.5 px-1"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#16161b]">
                      {row.session.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#5c5b63]">
                      <span>{row.session.date}</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-3 w-3" />
                        {formatDuration(row.durationMins)}
                      </span>
                      {row.checkOutReason && (
                        <span>· {formatCheckoutReason(row.checkOutReason)}</span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.classes}`}
                  >
                    {st.label}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
