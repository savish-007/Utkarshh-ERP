"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  LogOut,
  QrCode,
  RefreshCw,
  X,
  Download,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { DepartmentBadge } from "@/components/DepartmentBadge";
import {
  DEPARTMENTS,
  formatAttendanceStatus,
} from "@/lib/departments";

interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  studentId: string;
  phone: string | null;
  yearOfStudy: string | null;
  qrToken: string;
  lastDistanceM: number | null;
  isInsideZone: boolean;
  totalAttendances: number;
  currentAttendance: {
    id: string;
    status: string;
    checkInAt: string;
  } | null;
}

export default function HeadMembersPage() {
  const { user, activeSession } = useAuth();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // QR Modal state
  const [qrModal, setQrModal] = useState<{
    member: MemberRow;
    dataUrl: string;
    qrToken: string;
  } | null>(null);

  const loadMembers = useCallback(async () => {
    const res = await fetch("/api/members", { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    setMembers(json.members ?? []);
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  async function handleManualLogout(member: MemberRow) {
    if (!member.currentAttendance) return;
    const note = window.prompt(
      `Log out ${member.name}? Optional reason/note:`,
      "Approved early exit by Head"
    );
    if (note === null) return;
    setBusyId(member.id);
    try {
      const res = await fetch("/api/attendance/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendanceId: member.currentAttendance.id,
          notes: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setMessage(json.message);
        await loadMembers();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDepartmentChange(memberId: string, newDept: string) {
    setBusyId(memberId);
    try {
      const res = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ department: newDept }),
      });
      if (res.ok) {
        setMessage("Member department role updated.");
        await loadMembers();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulkLogout() {
    if (!activeSession) return;
    if (!window.confirm("Log out ALL currently present members?")) return;
    const res = await fetch("/api/attendance/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bulkAll: true,
        sessionId: activeSession.id,
        notes: "Bulk checkout by Head from Members & Exit panel.",
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setMessage(json.message);
      await loadMembers();
    }
  }

  async function openQrModal(member: MemberRow) {
    const res = await fetch(`/api/qr/${member.id}`, { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    setQrModal({
      member,
      dataUrl: json.dataUrl,
      qrToken: json.qrToken,
    });
  }

  async function regenerateMemberQr(memberId: string) {
    const res = await fetch("/api/qr/regenerate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: memberId }),
    });
    const json = await res.json();
    if (res.ok && qrModal) {
      setQrModal({
        ...qrModal,
        dataUrl: json.dataUrl,
        qrToken: json.qrToken,
      });
      setMessage(`Regenerated QR code for ${qrModal.member.name}.`);
      await loadMembers();
    }
  }

  if (user && user.role !== "HEAD") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-900">
        Only Theater Club Heads can manage the member roster and logout system.
      </div>
    );
  }

  const activeCount = members.filter(
    (m) => m.currentAttendance?.status === "CHECKED_IN"
  ).length;

  const filtered = members.filter((m) => {
    if (deptFilter !== "ALL" && m.department !== deptFilter) return false;
    const st = m.currentAttendance?.status ?? "ABSENT";
    if (statusFilter !== "ALL" && st !== statusFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.studentId.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-[#16161b]">
          Members
        </h1>

        <button
          onClick={handleBulkLogout}
          disabled={!activeSession || activeCount === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 cursor-pointer disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          Out All ({activeCount})
        </button>
      </div>

      {message && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {message}
          </span>
          <button
            onClick={() => setMessage("")}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e5e1d8] bg-white p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8b8980]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, Student ID, or email..."
            className="w-full rounded-xl border border-[#d6d1c6] pl-9 pr-3 py-2 text-xs outline-none focus:border-[#16161b]"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-xl border border-[#d6d1c6] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All Roles</option>
          {DEPARTMENTS.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#d6d1c6] bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="CHECKED_IN">Present (In Hall)</option>
          <option value="AUTO_LOGGED_OUT">Auto-Exited Area</option>
          <option value="CHECKED_OUT">Logged Out</option>
          <option value="ABSENT">Not Checked In</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#e5e1d8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#e5e1d8] bg-[#f7f6f2] text-xs font-semibold uppercase tracking-wider text-[#5c5b63]">
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Role / Department</th>
                <th className="px-4 py-3">Zone Status</th>
                <th className="px-4 py-3">Session Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede7]">
              {filtered.map((m) => {
                const isPresent = m.currentAttendance?.status === "CHECKED_IN";
                const statusInfo = m.currentAttendance
                  ? formatAttendanceStatus(m.currentAttendance.status)
                  : {
                      label: "Not Checked In",
                      classes: "bg-stone-100 text-stone-600 border-stone-200",
                    };
                return (
                  <tr key={m.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#16161b]">
                          {m.name}
                        </span>
                        {m.role === "HEAD" && (
                          <span className="rounded bg-[#16161b] px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            HEAD
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#5c5b63]">
                        {m.studentId} · {m.email}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <DepartmentBadge department={m.department} size="xs" />
                        <select
                          aria-label={`Change role for ${m.name}`}
                          value={m.department}
                          disabled={busyId === m.id}
                          onChange={(e) =>
                            handleDepartmentChange(m.id, e.target.value)
                          }
                          className="rounded-lg border border-[#d6d1c6] bg-white px-2 py-1 text-[11px]"
                        >
                          {m.role === "HEAD" && (
                            <option value="ALL">All Departments</option>
                          )}
                          {DEPARTMENTS.map((d) => (
                            <option key={d.key} value={d.key}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`font-semibold ${
                          m.isInsideZone ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {m.isInsideZone ? "Inside" : "Outside"}
                      </span>
                      <span className="ml-1 text-[#8b8980] tabular-nums">
                        ({m.lastDistanceM ?? "—"}m)
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.classes}`}
                      >
                        {statusInfo.label}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => openQrModal(m)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#d6d1c6] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#16161b] hover:bg-stone-50 cursor-pointer"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          QR
                        </button>
                        {isPresent && (
                          <button
                            onClick={() => handleManualLogout(m)}
                            disabled={busyId === m.id}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#b42318] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#912018] cursor-pointer disabled:opacity-50"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                            Log Out
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Member QR Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-[#e5e1d8] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#16161b]">
                  {qrModal.member.name}
                </h3>
                <div className="mt-1 flex items-center gap-2">
                  <DepartmentBadge department={qrModal.member.department} size="xs" />
                  <span className="font-mono text-xs text-[#5c5b63]">
                    {qrModal.member.studentId}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setQrModal(null)}
                className="rounded-lg p-1 text-[#5c5b63] hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 flex flex-col items-center">
              <img
                src={qrModal.dataUrl}
                alt="Member QR Code"
                className="h-56 w-56 rounded-2xl border-2 border-[#16161b] p-2"
              />
              <div className="mt-3 font-mono text-xs font-bold text-[#16161b]">
                {qrModal.qrToken}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <a
                href={qrModal.dataUrl}
                download={`QR-${qrModal.member.studentId}.png`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16161b] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#2a2a33]"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
              <button
                onClick={() => regenerateMemberQr(qrModal.member.id)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
