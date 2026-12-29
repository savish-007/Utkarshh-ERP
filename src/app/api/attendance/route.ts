import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("sessionId") || "";
    const department = searchParams.get("department") || "";
    const status = searchParams.get("status") || "";
    const query = (searchParams.get("q") || "").trim().toLowerCase();
    const includeEvents = searchParams.get("events") === "1";

    const where: Record<string, unknown> = {};
    if (user.role !== "HEAD") {
      where.userId = user.id;
    } else if (searchParams.get("userId")) {
      where.userId = searchParams.get("userId");
    }

    if (sessionId && sessionId !== "ALL") {
      where.sessionId = sessionId;
    }
    if (department && department !== "ALL") {
      where.department = department;
    }
    if (status && status !== "ALL") {
      where.status = status;
    }

    let records = await prisma.attendance.findMany({
      where,
      include: {
        user: { select: PUBLIC_USER_SELECT },
        session: {
          select: {
            id: true,
            title: true,
            date: true,
            startTime: true,
            endTime: true,
            status: true,
          },
        },
        checkedOutBy: {
          select: { id: true, name: true },
        },
      },
      orderBy: { checkInAt: "desc" },
      take: 250,
    });

    if (query) {
      records = records.filter(
        (r) =>
          r.user.name.toLowerCase().includes(query) ||
          r.user.studentId.toLowerCase().includes(query) ||
          r.user.email.toLowerCase().includes(query) ||
          r.session.title.toLowerCase().includes(query)
      );
    }

    let events: unknown[] = [];
    if (includeEvents) {
      const eventWhere: Record<string, unknown> =
        user.role === "HEAD" ? {} : { userId: user.id };
      if (sessionId && sessionId !== "ALL") {
        eventWhere.sessionId = sessionId;
      }
      events = await prisma.geofenceEvent.findMany({
        where: eventWhere,
        include: {
          user: {
            select: { id: true, name: true, studentId: true, department: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
    }

    return NextResponse.json({ records, events });
  } catch (error) {
    console.error("List attendance error:", error);
    return NextResponse.json(
      { error: "Failed to load attendance logs." },
      { status: 500 }
    );
  }
}
