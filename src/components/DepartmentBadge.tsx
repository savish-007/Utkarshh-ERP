"use client";

import React from "react";
import {
  Hammer,
  Package,
  Shirt,
  Sparkles,
  Music2,
  Camera,
  ShieldCheck,
} from "lucide-react";
import { getDepartmentMeta } from "@/lib/departments";

export function DepartmentIcon({
  department,
  className = "h-3.5 w-3.5",
}: {
  department: string;
  className?: string;
}) {
  switch (department) {
    case "SET":
      return <Hammer className={className} />;
    case "PROPERTY":
      return <Package className={className} />;
    case "COSTUME":
      return <Shirt className={className} />;
    case "MAKEUP":
      return <Sparkles className={className} />;
    case "INSTRUMENTS":
      return <Music2 className={className} />;
    case "SOCIAL_MEDIA":
      return <Camera className={className} />;
    case "ALL":
      return <ShieldCheck className={className} />;
    default:
      return <Hammer className={className} />;
  }
}

export function DepartmentBadge({
  department,
  size = "sm",
  showIcon = true,
  className = "",
}: {
  department: string;
  size?: "xs" | "sm" | "md";
  showIcon?: boolean;
  className?: string;
}) {
  const meta = getDepartmentMeta(department);
  const sizing =
    size === "xs"
      ? "px-2 py-0.5 text-[11px] gap-1"
      : size === "md"
      ? "px-3 py-1.5 text-sm gap-2"
      : "px-2.5 py-1 text-xs gap-1.5";

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold whitespace-nowrap ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder} ${sizing} ${className}`}
    >
      {showIcon && <DepartmentIcon department={department} className={size === "md" ? "h-4 w-4" : "h-3 w-3"} />}
      <span>{meta.label}</span>
    </span>
  );
}
