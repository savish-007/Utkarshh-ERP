import Link from "next/link";
import { ArrowRight, QrCode, MapPin } from "lucide-react";
import { DEPARTMENTS } from "@/lib/departments";
import { DepartmentIcon } from "@/components/DepartmentBadge";

export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md flex-col justify-center px-5 py-10">
      <div className="rounded-3xl border border-[#e5e1d8] bg-white p-7 text-center shadow-sm">
        <img
          src="/logo.png"
          alt="Utkarshh Abhinaya"
          className="mx-auto h-24 w-auto object-contain"
        />

        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#16161b]">
          Utkarshh Abhinaya
        </h1>

        <div className="mt-5 flex flex-wrap justify-center gap-1.5">
          {DEPARTMENTS.map((dept) => (
            <span
              key={dept.key}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${dept.badgeBg} ${dept.badgeText} ${dept.badgeBorder}`}
            >
              <DepartmentIcon department={dept.key} className="h-3 w-3" />
              {dept.label}
            </span>
          ))}
        </div>

        <div className="mt-7 space-y-2.5">
          <Link
            href="/login"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16161b] px-5 text-sm font-semibold text-white active:scale-[0.99] transition"
          >
            Login
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/register"
            className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#b42318] px-5 text-sm font-semibold text-white active:scale-[0.99] transition"
          >
            Register
          </Link>
        </div>

        <div className="mt-6 flex items-center justify-center gap-5 text-[11px] font-medium text-[#5c5b63]">
          <span className="inline-flex items-center gap-1">
            <QrCode className="h-3.5 w-3.5 text-[#b42318]" />
            QR Pass
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-emerald-600" />
            Zone Lock
          </span>
        </div>
      </div>
    </div>
  );
}
