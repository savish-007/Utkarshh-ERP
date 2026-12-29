"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, AlertCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed.");
        return;
      }
      await refresh();
      router.push("/dashboard");
    } catch {
      setError("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md flex-col justify-center px-4 py-8">
      <div className="rounded-3xl border border-[#e5e1d8] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <img
            src="/logo.png"
            alt="Utkarshh Abhinaya"
            className="h-16 w-auto object-contain"
          />
          <h1 className="mt-2 text-lg font-extrabold tracking-tight text-[#16161b]">
            Utkarshh Abhinaya
          </h1>
        </div>

        {error && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#5c5b63]">
              Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              className="mt-1.5 min-h-[46px] w-full rounded-2xl border border-[#d6d1c6] bg-white px-4 text-sm text-[#16161b] outline-none focus:border-[#16161b]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5c5b63]">
              Password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 min-h-[46px] w-full rounded-2xl border border-[#d6d1c6] bg-white px-4 text-sm text-[#16161b] outline-none focus:border-[#16161b]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16161b] px-4 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Signing in..." : "Login"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#5c5b63]">
          New member?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#b42318] hover:underline"
          >
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
