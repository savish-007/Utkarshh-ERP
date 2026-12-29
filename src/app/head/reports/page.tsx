"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Printer, Search, Clock } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { DepartmentBadge } from "@/components/DepartmentBadge";
import {
  DEPARTMENTS,
  formatAttendanceStatus,
  formatCheckoutReason,
  formatDuration,
} from "@/lib/departments";

interface SessionOption {
  id: string;
  title: string;
  date: string;
  status: string;
}

interface AttendanceRow {
  id: string;
  department: string;
  status: string;
  checkInAt: string;
  checkInDistanceM: number;
  checkOutAt: string | null;
  checkOutDistanceM: number | null;
  checkOutReason: string | null;
  durationMins: number | null;
  notes: string | null;
  user: {
    name: string;
    studentId: string;
    email: string;
  };
  session: {
    title: string;
    date: string;
  };
  checkedOutBy: { name: string } | null;
}

interface EventRow {
  id: string;
  eventType: string;
  distanceMeters: number | null;
  isInside: boolean;
  detail: string;
  createdAt: string;
  user: {
    name: string;
    studentId: string;
    department: string;
  };
}

export default function HeadReportsPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<SessionOption[]>([]);
  const [records, setRecords] = useState<AttendanceRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [sessionId, setSessionId] = useState("ALL");
  const [department, setDepartment] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"ATTENDANCE" | "AUDIT">("ATTENDANCE");

  const loadReports = useCallback(async () => {
    const params = new URLSearchParams({
      events: "1",
      sessionId,
      department,
      status,
      q: query,
    });
    const res = await fetch(`/api/attendance?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const json = await res.json();
    setRecords(json.records ?? []);
    setEvents(json.events ?? []);
  }, [sessionId, department, status, query]);

  useEffect(() => {
    fetch("/api/sessions")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.sessions && setSessions(j.sessions));
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (user && user.role !== "HEAD") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-900">
        Only Theater Club Heads can access ERP attendance reports.
      </div>
    );
  }

  const exportUrl = `/api/attendance/export?sessionId=${encodeURIComponent(
    sessionId
  )}&department=${encodeURIComponent(department)}`;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-[#16161b]">
          Logs
        </h1>

        <div className="no-print flex gap-2">
          <a
            href={exportUrl}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16161b] px-3 py-2 text-xs font-semibold text-white"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" />
            CSV
          </a>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6d1c6] bg-white px-3 py-2 text-xs font-semibold text-[#16161b] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print grid gap-3 rounded-2xl border border-[#e5e1d8] bg-white p-4 md:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8b8980]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search member or ID..."
            className="w-full rounded-xl border border-[#d6d1c6] pl-9 pr-3 py-2 text-xs outline-none focus:border-[#16161b]"
          />
        </div>
        <select
          value={sessionId}
          onChange={(e) => setSessionId(e.target.value)}
          className="rounded-xl border border-[#d6d1c6] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All Rehearsal Sessions</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.date} — {s.title}
            </option>
          ))}
        </select>
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-xl border border-[#d6d1c6] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All 6 Roles</option>
          {DEPARTMENTS.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-[#d6d1c6] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="CHECKED_IN">Present (In Hall)</option>
          <option value="CHECKED_OUT">Logged Out (Manual)</option>
          <option value="AUTO_LOGGED_OUT">Auto-Exited Area</option>
        </select>
      </div>

      {/* Tabs */}
      <div className="no-print flex gap-2">
        <button
          onClick={() => setTab("ATTENDANCE")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
            tab === "ATTENDANCE"
              ? "bg-[#16161b] text-white"
              : "border border-[#e5e1d8] bg-white text-[#5c5b63]"
          }`}
        >
          Attendance Ledger ({records.length})
        </button>
        <button
          onClick={() => setTab("AUDIT")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
            tab === "AUDIT"
              ? "bg-[#16161b] text-white"
              : "border border-[#e5e1d8] bg-white text-[#5c5b63]"
          }`}
        >
          Geofence &amp; Exit Audit ({events.length})
        </button>
      </div>

      {tab === "ATTENDANCE" ? (
        <div className="overflow-hidden rounded-2xl border border-[#e5e1d8] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5e1d8] bg-[#f7f6f2] font-semibold uppercase tracking-wider text-[#5c5b63]">
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Session</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Check-In (Dist)</th>
                  <th className="px-4 py-3">Check-Out</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Exit Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efede7]">
                {records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-[#5c5b63]"
                    >
                      No attendance logs match these filters.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => {
                    const st = formatAttendanceStatus(r.status);
                    return (
                      <tr key={r.id} className="hover:bg-[#faf9f6]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#16161b]">
                            {r.user.name}
                          </div>
                          <div className="font-mono text-[10px] text-[#5c5b63]">
                            {r.user.studentId}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <DepartmentBadge department={r.department} size="xs" />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#16161b]">
                            {r.session.title}
                          </div>
                          <div className="text-[10px] text-[#8b8980]">
                            {r.session.date}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${st.classes}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {new Date(r.checkInAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          <span className="ml-1 text-[#8b8980]">
                            ({r.checkInDistanceM}m)
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {r.checkOutAt
                            ? new Date(r.checkOutAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                        <td className="px-4 py-3 font-medium tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-[#8b8980]" />
                            {formatDuration(r.durationMins)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[#5c5b63]">
                          <div>{formatCheckoutReason(r.checkOutReason)}</div>
                          {r.checkedOutBy && (
                            <div className="text-[10px] text-[#8b8980]">
                              By {r.checkedOutBy.name}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#e5e1d8] bg-white p-5 divide-y divide-[#efede7]">
          {events.map((evt) => (
            <div
              key={evt.id}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#16161b]">
                  <span>{evt.user.name}</span>
                  <DepartmentBadge department={evt.user.department} size="xs" />
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      evt.eventType === "AUTO_LOGOUT" ||
                      evt.eventType === "REJECTED_OUTSIDE"
                        ? "bg-red-100 text-red-800"
                        : evt.eventType === "CHECK_IN"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-stone-100 text-stone-700"
                    }`}
                  >
                    {evt.eventType}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#5c5b63]">{evt.detail}</p>
              </div>
              <div className="shrink-0 font-mono text-[11px] text-[#8b8980]">
                {new Date(evt.createdAt).toLocaleString([], {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
