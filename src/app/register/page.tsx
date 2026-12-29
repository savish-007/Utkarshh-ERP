"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, ArrowRight } from "lucide-react";
import { DEPARTMENTS, YEAR_OPTIONS } from "@/lib/departments";
import { DepartmentIcon } from "@/components/DepartmentBadge";
import { useAuth } from "@/components/AuthProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();

  const [department, setDepartment] = useState<string>("SET");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("2nd Year");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          department,
          name,
          email,
          phone,
          yearOfStudy,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      await refresh();
      router.push(data.user?.role === "HEAD" ? "/dashboard" : "/member/qr");
    } catch {
      setError("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-6 sm:py-10">
      <div className="rounded-3xl border border-[#e5e1d8] bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight text-[#16161b]">
            Register
          </h1>
          <Link
            href="/login"
            className="text-xs font-semibold text-[#b42318] hover:underline"
          >
            Login
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Role Selector — icon + label only */}
          <div>
            <label className="block text-xs font-semibold text-[#5c5b63]">
              Role
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DEPARTMENTS.map((dept) => {
                const selected = department === dept.key;
                return (
                  <button
                    key={dept.key}
                    type="button"
                    onClick={() => setDepartment(dept.key)}
                    className={`relative flex min-h-[54px] items-center gap-2 rounded-2xl border px-3 py-2 text-left transition cursor-pointer ${
                      selected
                        ? `${dept.badgeBg} ${dept.badgeBorder} ring-2 ring-offset-1`
                        : "border-[#e5e1d8] bg-white"
                    }`}
                    style={
                      selected
                        ? ({
                            "--tw-ring-color": dept.accentHex,
                          } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <DepartmentIcon
                      department={dept.key}
                      className={`h-4 w-4 shrink-0 ${
                        selected ? dept.badgeText : "text-[#5c5b63]"
                      }`}
                    />
                    <span className="text-xs font-bold text-[#16161b] leading-tight">
                      {dept.label}
                    </span>
                    {selected && (
                      <span
                        className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: dept.accentHex }}
                      >
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#5c5b63]">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#d6d1c6] bg-white px-4 text-sm outline-none focus:border-[#16161b]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5c5b63]">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@college.edu"
                className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#d6d1c6] bg-white px-4 text-sm outline-none focus:border-[#16161b]"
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
                  placeholder="98XXXXXXXX"
                  className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#d6d1c6] bg-white px-3.5 text-sm outline-none focus:border-[#16161b]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5c5b63]">
                  Year
                </label>
                <select
                  value={yearOfStudy}
                  onChange={(e) => setYearOfStudy(e.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#d6d1c6] bg-white px-3 text-sm outline-none focus:border-[#16161b]"
                >
                  {YEAR_OPTIONS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5c5b63]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#d6d1c6] bg-white px-4 text-sm outline-none focus:border-[#16161b]"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#b42318] px-5 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Creating..." : "Create Account"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
