"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Upload,
  CheckCircle2,
  XCircle,
  MapPin,
  Search,
  ShieldAlert,
  LogOut,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { DepartmentBadge } from "@/components/DepartmentBadge";
import { offsetCoordinate } from "@/lib/geofence";

interface RosterMember {
  id: string;
  name: string;
  studentId: string;
  department: string;
  qrToken: string;
  lastDistanceM: number | null;
  isInsideZone: boolean;
  currentAttendance: {
    id: string;
    status: string;
  } | null;
}

interface ScanOutcome {
  ok: boolean;
  action?: string;
  message: string;
  distanceMeters?: number | null;
  radiusMeters?: number | null;
  memberName?: string;
  department?: string;
  timestamp: string;
}

export default function HeadScannerPage() {
  const { user, activeArea, activeSession, refresh } = useAuth();
  const [members, setMembers] = useState<RosterMember[]>([]);
  const [manualToken, setManualToken] = useState("");
  const [scanMode, setScanMode] = useState<"AUTO" | "CHECK_IN" | "CHECK_OUT">(
    "AUTO"
  );
  const [gpsMode, setGpsMode] = useState<
    "MEMBER_LAST" | "HEAD_LIVE" | "SIM_INSIDE" | "SIM_OUTSIDE"
  >("MEMBER_LAST");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [latestOutcome, setLatestOutcome] = useState<ScanOutcome | null>(null);
  const [history, setHistory] = useState<ScanOutcome[]>([]);
  const [filterQ, setFilterQ] = useState("");
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const lastDecodedRef = useRef<{ text: string; at: number }>({
    text: "",
    at: 0,
  });

  const loadMembers = useCallback(async () => {
    const res = await fetch("/api/members", { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    setMembers(
      (json.members ?? []).filter(
        (m: { role: string }) => m.role === "MEMBER"
      )
    );
  }, []);

  useEffect(() => {
    loadMembers();
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [loadMembers]);

  async function resolveScanCoords(): Promise<{
    memberLat?: number;
    memberLng?: number;
    useMemberLastLocation?: boolean;
  }> {
    if (gpsMode === "MEMBER_LAST") {
      return { useMemberLastLocation: true };
    }
    if (gpsMode === "SIM_INSIDE" && activeArea) {
      const p = offsetCoordinate(
        activeArea.latitude,
        activeArea.longitude,
        16,
        -12
      );
      return { memberLat: p.lat, memberLng: p.lng };
    }
    if (gpsMode === "SIM_OUTSIDE" && activeArea) {
      const p = offsetCoordinate(
        activeArea.latitude,
        activeArea.longitude,
        activeArea.radiusMeters + 65,
        35
      );
      return { memberLat: p.lat, memberLng: p.lng };
    }
    if (gpsMode === "HEAD_LIVE" && navigator.geolocation) {
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              memberLat: pos.coords.latitude,
              memberLng: pos.coords.longitude,
            }),
          () => resolve({ useMemberLastLocation: true }),
          { enableHighAccuracy: true, timeout: 6000 }
        );
      });
    }
    return { useMemberLastLocation: true };
  }

  async function submitQr(rawQr: string) {
    if (!rawQr.trim() || processing) return;
    setProcessing(true);
    try {
      const coords = await resolveScanCoords();
      const res = await fetch("/api/attendance/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrRaw: rawQr,
          mode: scanMode,
          ...coords,
        }),
      });
      const json = await res.json();
      const outcome: ScanOutcome = {
        ok: res.ok,
        action: json.action,
        message: json.message || json.error || "Scan processed.",
        distanceMeters: json.distanceMeters,
        radiusMeters: json.radiusMeters,
        memberName: json.member?.name,
        department: json.member?.department,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      };
      setLatestOutcome(outcome);
      setHistory((prev) => [outcome, ...prev].slice(0, 12));
      setManualToken("");
      await Promise.all([loadMembers(), refresh()]);
    } finally {
      setProcessing(false);
    }
  }

  async function startCamera() {
    setCameraError("");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5Qr = new Html5Qrcode("stagetrack-qr-reader");
      await html5Qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const now = Date.now();
          if (
            decodedText === lastDecodedRef.current.text &&
            now - lastDecodedRef.current.at < 3500
          ) {
            return;
          }
          lastDecodedRef.current = { text: decodedText, at: now };
          submitQr(decodedText);
        },
        () => {}
      );
      scannerRef.current = html5Qr;
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera unavailable: ${err.message}. You can upload a QR image or use the Member Quick-Scan list.`
          : "Could not access camera."
      );
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current.clear();
      scannerRef.current = null;
    }
    setCameraActive(false);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError("");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("stagetrack-qr-file-tmp");
      const decoded = await scanner.scanFile(file, false);
      scanner.clear();
      await submitQr(decoded);
    } catch {
      setCameraError(
        "Could not detect a valid StageTrack QR code in that image."
      );
    }
    e.target.value = "";
  }

  if (user && user.role !== "HEAD") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-900">
        Only Theater Club Heads can access the QR Attendance Scanner.
      </div>
    );
  }

  const filteredMembers = members.filter(
    (m) =>
      m.name.toLowerCase().includes(filterQ.toLowerCase()) ||
      m.studentId.toLowerCase().includes(filterQ.toLowerCase()) ||
      m.department.toLowerCase().includes(filterQ.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div id="stagetrack-qr-file-tmp" className="hidden" />

      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-[#16161b]">
          QR Scanner
        </h1>
        {activeArea && (
          <div className="inline-flex items-center gap-1 rounded-full border border-[#e5e1d8] bg-white px-3 py-1 text-[11px] font-semibold text-[#16161b]">
            <MapPin className="h-3 w-3 text-[#b42318]" />
            {activeArea.radiusMeters}m zone
          </div>
        )}
      </div>

      {!activeSession && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
          Start a session first from Home.
        </div>
      )}

      {/* Latest Scan Feedback */}
      {latestOutcome && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 shadow-sm ${
            latestOutcome.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-red-300 bg-red-50 text-red-950"
          }`}
        >
          {latestOutcome.ok ? (
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
          )}
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold">{latestOutcome.message}</span>
              {latestOutcome.department && (
                <DepartmentBadge department={latestOutcome.department} size="xs" />
              )}
            </div>
            <div className="mt-1 text-xs opacity-80">
              {latestOutcome.timestamp}
              {latestOutcome.distanceMeters !== undefined &&
                latestOutcome.distanceMeters !== null && (
                  <>
                    {" "}
                    · Distance: <strong>{latestOutcome.distanceMeters}m</strong>
                    {latestOutcome.radiusMeters
                      ? ` (Zone limit: ${latestOutcome.radiusMeters}m)`
                      : ""}
                  </>
                )}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Scanner Controls */}
        <div className="space-y-4 lg:col-span-6">
          <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5 space-y-4">
            {/* Scan Mode & GPS Mode */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#5c5b63]">
                  Scan Action Mode
                </label>
                <select
                  value={scanMode}
                  onChange={(e) =>
                    setScanMode(
                      e.target.value as "AUTO" | "CHECK_IN" | "CHECK_OUT"
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#d6d1c6] bg-white px-3 py-2 text-xs font-semibold text-[#16161b]"
                >
                  <option value="AUTO">Auto Toggle (In / Out)</option>
                  <option value="CHECK_IN">Check In Only</option>
                  <option value="CHECK_OUT">Log Out Only</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5c5b63]">
                  Geofence Location Check
                </label>
                <select
                  value={gpsMode}
                  onChange={(e) =>
                    setGpsMode(
                      e.target.value as
                        | "MEMBER_LAST"
                        | "HEAD_LIVE"
                        | "SIM_INSIDE"
                        | "SIM_OUTSIDE"
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#d6d1c6] bg-white px-3 py-2 text-xs font-semibold text-[#16161b]"
                >
                  <option value="MEMBER_LAST">Member&rsquo;s Last GPS Ping</option>
                  <option value="HEAD_LIVE">Use Scanner Device GPS</option>
                  <option value="SIM_INSIDE">Test: Inside Hall (18m)</option>
                  <option value="SIM_OUTSIDE">Test: Outside Area (Block!)</option>
                </select>
              </div>
            </div>

            {/* Camera viewport */}
            <div className="overflow-hidden rounded-2xl border border-[#e5e1d8] bg-[#16161b]">
              <div
                id="stagetrack-qr-reader"
                className="min-h-[240px] w-full flex items-center justify-center text-xs text-stone-400"
              >
                {!cameraActive && "Camera preview stopped"}
              </div>
            </div>

            {cameraError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {cameraError}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {cameraActive ? (
                <button
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  <CameraOff className="h-4 w-4" />
                  Stop Camera
                </button>
              ) : (
                <button
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#16161b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2a2a33] cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-amber-400" />
                  Start Camera Scanner
                </button>
              )}

              <label className="inline-flex items-center gap-2 rounded-xl border border-[#d6d1c6] bg-white px-4 py-2.5 text-xs font-semibold text-[#16161b] hover:bg-stone-50 cursor-pointer">
                <Upload className="h-4 w-4" />
                Upload QR Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Manual Token Entry */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitQr(manualToken);
              }}
              className="flex gap-2 border-t border-[#e5e1d8] pt-4"
            >
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste QR token or Student ID (e.g. TH-2026-302)"
                className="flex-1 rounded-xl border border-[#d6d1c6] px-3.5 py-2 text-xs font-mono uppercase outline-none focus:border-[#16161b]"
              />
              <button
                type="submit"
                disabled={processing || !manualToken.trim()}
                className="rounded-xl bg-[#b42318] px-4 py-2 text-xs font-semibold text-white hover:bg-[#912018] cursor-pointer disabled:opacity-50"
              >
                Verify
              </button>
            </form>
          </div>

          {/* Scan Log History */}
          {history.length > 0 && (
            <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5">
              <h2 className="text-sm font-bold text-[#16161b]">
                This Session&rsquo;s Scan Feed
              </h2>
              <div className="mt-3 space-y-2">
                {history.map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      item.ok
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-red-200 bg-red-50/70 text-red-900"
                    }`}
                  >
                    <span className="font-medium truncate pr-2">
                      {item.message}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] opacity-75">
                      {item.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Quick Member QR Roster */}
        <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#16161b]">Quick Scan</h2>
          </div>

          <div className="relative mt-4">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8b8980]" />
            <input
              type="text"
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              placeholder="Search name, ID, or role..."
              className="w-full rounded-xl border border-[#d6d1c6] pl-9 pr-3 py-2 text-xs outline-none focus:border-[#16161b]"
            />
          </div>

          <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
            {filteredMembers.map((m) => {
              const isPresent = m.currentAttendance?.status === "CHECKED_IN";
              return (
                <div
                  key={m.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#e5e1d8] p-3.5 sm:flex-row sm:items-center sm:justify-between hover:border-[#c9c3b6] transition"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#16161b]">
                        {m.name}
                      </span>
                      <DepartmentBadge department={m.department} size="xs" />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#5c5b63]">
                      <span className="font-mono">{m.studentId}</span>
                      <span>·</span>
                      <span
                        className={
                          m.isInsideZone
                            ? "font-semibold text-emerald-700"
                            : "font-semibold text-red-700"
                        }
                      >
                        {m.isInsideZone ? "GPS Inside" : "GPS Outside"} (
                        {m.lastDistanceM ?? "—"}m)
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => submitQr(m.qrToken)}
                    disabled={processing}
                    className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                      isPresent
                        ? "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                        : "bg-[#16161b] text-white hover:bg-[#2a2a33]"
                    }`}
                  >
                    {isPresent ? (
                      <>
                        <LogOut className="h-3.5 w-3.5" />
                        Scan Out
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        Scan QR In
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
