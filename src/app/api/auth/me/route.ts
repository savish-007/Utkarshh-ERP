import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({
        user: null,
        activeArea: null,
        activeSession: null,
        currentAttendance: null,
      });
    }

    const activeArea = await prisma.practiceArea.findFirst({
      where: { isActive: true },
    });

    const activeSession = await prisma.practiceSession.findFirst({
      where: { status: "ACTIVE" },
      include: { practiceArea: true },
      orderBy: { createdAt: "desc" },
    });

    const currentAttendance = activeSession
      ? await prisma.attendance.findFirst({
          where: {
            sessionId: activeSession.id,
            userId: user.id,
          },
          orderBy: { checkInAt: "desc" },
        })
      : null;

    return NextResponse.json({
      user,
      activeArea,
      activeSession,
      currentAttendance,
    });
  } catch (error) {
    console.error("Auth me error:", error);
    return NextResponse.json({ error: "Failed to load session" }, { status: 500 });
  }
}
