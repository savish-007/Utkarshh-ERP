import { NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role !== "HEAD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const activeArea = await prisma.practiceArea.findFirst({
      where: { isActive: true },
    });

    const activeSession = await prisma.practiceSession.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
    });

    const users = await prisma.user.findMany({
      select: {
        ...PUBLIC_USER_SELECT,
        _count: {
          select: { attendances: true },
        },
        attendances: activeSession
          ? {
              where: { sessionId: activeSession.id },
              orderBy: { checkInAt: "desc" },
              take: 1,
            }
          : false,
      },
      orderBy: [{ role: "asc" }, { department: "asc" }, { name: "asc" }],
    });

    const members = users.map((u) => ({
      ...u,
      totalAttendances: u._count.attendances,
      currentAttendance:
        activeSession && Array.isArray(u.attendances)
          ? u.attendances[0] ?? null
          : null,
    }));

    return NextResponse.json({
      members,
      activeArea,
      activeSession,
    });
  } catch (error) {
    console.error("List members error:", error);
    return NextResponse.json(
      { error: "Failed to load members." },
      { status: 500 }
    );
  }
}
