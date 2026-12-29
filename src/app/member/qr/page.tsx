"use client";

import React, { useEffect, useState } from "react";
import {
  Download,
  Printer,
  RefreshCw,
  MapPin,
  CheckCircle2,
  XCircle,
  Navigation,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { DepartmentBadge } from "@/components/DepartmentBadge";
import { getDepartmentMeta } from "@/lib/departments";

export default function MemberQrPage() {
  const { user, activeArea, currentAttendance, refresh } = useAuth();
  const [dataUrl, setDataUrl] = useState<string>("");
  const [qrToken, setQrToken] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string>("");

  async function loadQr() {
    setLoading(true);
    try {
      const res = await fetch("/api/qr/me", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setDataUrl(json.dataUrl);
      setQrToken(json.qrToken);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQr();
  }, []);

  async function handleRegenerate() {
    if (!window.confirm("Regenerate QR code?")) return;
    setLoading(true);
    try {
      const res = await fetch("/api/qr/regenerate", { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        setDataUrl(json.dataUrl);
        setQrToken(json.qrToken);
        setMessage("QR updated");
        await refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!dataUrl || !user) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `QR-${user.studentId}.png`;
    link.click();
  }

  function handlePingGps() {
    if (!navigator.geolocation) {
      setMessage("GPS unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const res = await fetch("/api/attendance/location-ping", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        });
        const json = await res.json();
        if (res.ok) {
          setMessage(
            json.isInside
              ? `Inside (${json.distanceMeters}m)`
              : `Outside (${json.distanceMeters}m)`
          );
          await refresh();
        }
      },
      () => setMessage("Enable GPS")
    );
  }

  if (!user) {
    return (
      <div className="p-8 text-center text-xs text-[#5c5b63]">Loading...</div>
    );
  }

  const meta = getDepartmentMeta(user.department);

  return (
    <div className="mx-auto max-w-sm space-y-4">
      {message && (
        <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-center text-xs font-semibold text-emerald-900">
          {message}
        </div>
      )}

      {/* ID Card */}
      <div className="print-only-card overflow-hidden rounded-3xl border border-[#e5e1d8] bg-white shadow-md">
        <div
          className="px-5 py-4 text-white"
          style={{ backgroundColor: meta.accentHex }}
        >
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
            Utkarshh Abhinaya
          </div>
          <div className="mt-0.5 text-lg font-extrabold tracking-tight">
            {user.name}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-white/85">
            <span className="font-mono font-semibold">{user.studentId}</span>
            {user.yearOfStudy && (
              <>
                <span>·</span>
                <span>{user.yearOfStudy}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center px-5 py-6">
          <DepartmentBadge department={user.department} size="md" />

          <div className="mt-4 rounded-2xl border-2 border-[#16161b] bg-white p-2.5">
            {loading ? (
              <div className="flex h-56 w-56 items-center justify-center text-xs text-[#5c5b63]">
                Loading...
              </div>
            ) : (
              <img
                src={dataUrl}
                alt={`QR ${user.name}`}
                className="h-56 w-56"
              />
            )}
          </div>

          <div className="mt-3 font-mono text-xs font-bold text-[#16161b]">
            {qrToken || user.qrToken}
          </div>

          <div className="mt-4 flex w-full items-center justify-between border-t border-[#efede7] pt-3 text-xs">
            <span className="inline-flex items-center gap-1 text-[#5c5b63] truncate pr-2">
              <MapPin className="h-3.5 w-3.5 text-[#b42318] shrink-0" />
              <span className="truncate">
                {activeArea ? activeArea.name : "Zone"}
              </span>
            </span>
            <span
              className={`inline-flex shrink-0 items-center gap-1 font-bold ${
                user.isInsideZone ? "text-emerald-700" : "text-red-700"
              }`}
            >
              {user.isInsideZone ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <XCircle className="h-3.5 w-3.5" />
              )}
              {user.isInsideZone ? "Inside" : "Outside"}
            </span>
          </div>

          {currentAttendance?.status === "CHECKED_IN" && (
            <div className="mt-3 w-full rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-center text-xs font-bold text-emerald-800">
              PRESENT
            </div>
          )}
        </div>
      </div>

      {/* Compact Action Grid */}
      <div className="no-print grid grid-cols-2 gap-2">
        <button
          onClick={handleDownload}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#16161b] text-xs font-semibold text-white cursor-pointer"
        >
          <Download className="h-4 w-4" />
          Save PNG
        </button>
        <button
          onClick={handlePingGps}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-800 cursor-pointer"
        >
          <Navigation className="h-4 w-4" />
          Check GPS
        </button>
        <button
          onClick={() => window.print()}
          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[#d6d1c6] bg-white text-xs font-semibold text-[#16161b] cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          Print
        </button>
        <button
          onClick={handleRegenerate}
          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-red-200 bg-red-50 text-xs font-semibold text-red-800 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh QR
        </button>
      </div>
    </div>
  );
}
