"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Save, CheckCircle2, QrCode, LogOut } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { DepartmentBadge, DepartmentIcon } from "@/components/DepartmentBadge";
import { DEPARTMENTS, YEAR_OPTIONS } from "@/lib/departments";

export default function ProfilePage() {
  const { user, refresh, logout } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("");
  const [department, setDepartment] = useState("SET");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || "");
      setYearOfStudy(user.yearOfStudy || "2nd Year");
      setDepartment(user.department);
    }
  }, [user]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    setError("");

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, yearOfStudy, department }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Update failed.");
      } else {
        setSavedMsg("Saved");
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  if (!user) {
    return (
      <div className="p-8 text-center text-xs text-[#5c5b63]">Loading...</div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      {/* Compact Profile Card */}
      <div className="rounded-3xl border border-[#e5e1d8] bg-white p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#16161b] text-lg font-extrabold text-amber-300">
            {user.name
              .split(" ")
              .map((p) => p[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-[#16161b]">
              {user.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <DepartmentBadge department={user.department} size="xs" />
              <span className="font-mono text-[11px] text-[#5c5b63]">
                {user.studentId}
              </span>
            </div>
          </div>
        </div>

        <Link
          href="/member/qr"
          className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-[#d6d1c6] bg-[#f7f6f2] text-xs font-semibold text-[#16161b]"
        >
          <QrCode className="h-4 w-4 text-[#b42318]" />
          Open QR Pass
        </Link>
      </div>

      {/* Edit Form */}
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-3xl border border-[#e5e1d8] bg-white p-5"
      >
        <div>
          <label className="block text-xs font-semibold text-[#5c5b63]">
            Role
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DEPARTMENTS.map((dept) => {
              const active = department === dept.key;
              return (
                <button
                  key={dept.key}
                  type="button"
                  onClick={() => setDepartment(dept.key)}
                  className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left cursor-pointer ${
                    active
                      ? `${dept.badgeBg} ${dept.badgeBorder} ring-2 ring-offset-1`
                      : "border-[#e5e1d8]"
                  }`}
                  style={
                    active
                      ? ({
                          "--tw-ring-color": dept.accentHex,
                        } as React.CSSProperties)
                      : undefined
                  }
                >
                  <DepartmentIcon
                    department={dept.key}
                    className={`h-3.5 w-3.5 ${
                      active ? dept.badgeText : "text-[#5c5b63]"
                    }`}
                  />
                  <span className="text-xs font-bold text-[#16161b]">
                    {dept.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#5c5b63]">
              Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6d1c6] px-3.5 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5c5b63]">
              Email
            </label>
            <input
              type="email"
              readOnly
              value={user.email}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#e5e1d8] bg-[#f7f6f2] px-3.5 text-sm text-[#5c5b63]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#5c5b63]">
                Phone
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6d1c6] px-3 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5c5b63]">
                Year
              </label>
              <select
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#d6d1c6] bg-white px-2.5 text-sm outline-none"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {savedMsg && (
          <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            {savedMsg}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16161b] text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save"}
        </button>
      </form>

      <button
        onClick={logout}
        className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-white text-sm font-semibold text-red-700 cursor-pointer"
      >
        <LogOut className="h-4 w-4" />
        Sign Out
      </button>
    </div>
  );
}
