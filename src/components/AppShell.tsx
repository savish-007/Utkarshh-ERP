"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  QrCode,
  ScanLine,
  MapPin,
  Users,
  FileText,
  User,
  LogOut,
  Theater,
  Radio,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { DepartmentBadge } from "./DepartmentBadge";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const HEAD_NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/head/scanner", label: "Scan", icon: ScanLine },
  { href: "/head/map", label: "Map", icon: MapPin },
  { href: "/head/members", label: "Members", icon: Users },
  { href: "/head/reports", label: "Logs", icon: FileText },
];

const MEMBER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/member/qr", label: "QR Pass", icon: QrCode },
  { href: "/profile", label: "Profile", icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, activeSession, activeArea, logout } = useAuth();

  const isPublicPage =
    pathname === "/" || pathname === "/login" || pathname === "/register";

  if (isPublicPage || !user) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f7f6f2]">
        <header className="no-print sticky top-0 z-30 border-b border-[#e5e1d8] bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-2">
              <img
                src="/logo.png"
                alt="Utkarshh Abhinaya"
                className="h-8 w-auto object-contain"
              />
              <span className="text-sm font-extrabold tracking-tight text-[#16161b]">
                Utkarshh Abhinaya
              </span>
            </Link>

            <div className="flex items-center gap-2">
              {user ? (
                <Link
                  href="/dashboard"
                  className="rounded-xl bg-[#16161b] px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Open App
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="rounded-xl px-3 py-1.5 text-xs font-semibold text-[#16161b] hover:bg-stone-100"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-xl bg-[#b42318] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    );
  }

  const mobileNav = user.role === "HEAD" ? HEAD_NAV : MEMBER_NAV;
  const desktopNav =
    user.role === "HEAD"
      ? [...HEAD_NAV, { href: "/profile", label: "Profile", icon: User }]
      : MEMBER_NAV;

  return (
    <div className="flex min-h-screen bg-[#f7f6f2]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-60 lg:flex-col bg-[#16161b] text-stone-100">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1">
            <img
              src="/logo.png"
              alt="Utkarshh Abhinaya"
              className="h-full w-full object-contain"
            />
          </div>
          <span className="text-xs font-extrabold tracking-tight text-white">
            Utkarshh Abhinaya
          </span>
        </div>

        <nav className="mt-4 flex-1 space-y-1 px-3">
          {desktopNav.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-white text-[#16161b]"
                    : "text-stone-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? "text-[#b42318]" : ""}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="rounded-xl bg-white/5 p-3">
            <div className="truncate text-sm font-semibold text-white">
              {user.name}
            </div>
            <div className="mt-1.5">
              <DepartmentBadge department={user.department} size="xs" />
            </div>
            <button
              onClick={logout}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-stone-200 hover:bg-red-500/20 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-60">
        {/* Compact Mobile-First App Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#e5e1d8] bg-white/95 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-[#e5e1d8] p-0.5 lg:hidden">
              <img
                src="/logo.png"
                alt="Utkarshh Abhinaya"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#16161b] truncate">
                <Radio
                  className={`h-3 w-3 shrink-0 ${
                    activeSession
                      ? "text-emerald-600 animate-pulse"
                      : "text-stone-400"
                  }`}
                />
                <span className="truncate">
                  {activeArea ? activeArea.name : "Utkarshh Abhinaya"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <DepartmentBadge department={user.department} size="xs" />
            <Link
              href="/profile"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#16161b] text-xs font-bold text-amber-300 lg:hidden"
              aria-label="Profile"
            >
              {user.name[0]?.toUpperCase()}
            </Link>
          </div>
        </header>

        {/* Scrollable page body with bottom padding for mobile tab bar */}
        <main className="flex-1 p-3.5 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          {children}
        </main>

        {/* Fixed Native-Style Bottom Navigation Bar (Mobile / Tablet) */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#e5e1d8] bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden">
          <div
            className={`mx-auto grid max-w-lg ${
              mobileNav.length === 5 ? "grid-cols-5" : "grid-cols-3"
            }`}
          >
            {mobileNav.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
                    isActive ? "text-[#b42318]" : "text-[#5c5b63]"
                  }`}
                >
                  <div
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                      isActive ? "bg-red-50" : ""
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
