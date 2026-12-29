import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { formatCheckoutReason, getDepartmentMeta } from "@/lib/departments";
import { prisma } from "@/lib/prisma";

function escapeCsv(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role !== "HEAD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId") || "";
    const department = searchParams.get("department") || "";

    const where: Record<string, unknown> = {};
    if (sessionId && sessionId !== "ALL") where.sessionId = sessionId;
    if (department && department !== "ALL") where.department = department;

    const records = await prisma.attendance.findMany({
      where,
      include: {
        user: { select: { name: true, studentId: true, email: true } },
        session: { select: { title: true, date: true } },
        checkedOutBy: { select: { name: true } },
      },
      orderBy: { checkInAt: "desc" },
    });

    const header = [
      "Session",
      "Date",
      "Member Name",
      "Student ID",
      "Email",
      "Department Role",
      "Status",
      "Check-In Time",
      "Check-In Distance (m)",
      "Check-Out Time",
      "Check-Out Distance (m)",
      "Duration (mins)",
      "Checkout Reason",
      "Checked Out By",
      "Notes",
    ];

    const rows = records.map((r) => [
      r.session.title,
      r.session.date,
      r.user.name,
      r.user.studentId,
      r.user.email,
      getDepartmentMeta(r.department).label,
      r.status,
      r.checkInAt.toISOString(),
      r.checkInDistanceM,
      r.checkOutAt ? r.checkOutAt.toISOString() : "",
      r.checkOutDistanceM ?? "",
      r.durationMins ?? "",
      formatCheckoutReason(r.checkOutReason),
      r.checkedOutBy?.name ?? "",
      r.notes ?? "",
    ]);

    const csv = [header, ...rows]
      .map((line) => line.map(escapeCsv).join(","))
      .join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="stagetrack-attendance-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    console.error("CSV export error:", error);
    return NextResponse.json(
      { error: "Failed to export attendance CSV." },
      { status: 500 }
    );
  }
}
