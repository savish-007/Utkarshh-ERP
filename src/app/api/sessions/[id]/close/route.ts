import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role !== "HEAD") {
      return NextResponse.json(
        { error: "Only Heads can close a rehearsal session." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const session = await prisma.practiceSession.findUnique({
      where: { id },
      include: {
        attendances: {
          where: { status: "CHECKED_IN" },
        },
      },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    const now = new Date();
    let checkedOutCount = 0;

    for (const att of session.attendances) {
      const durationMins = Math.max(
        1,
        Math.round((now.getTime() - att.checkInAt.getTime()) / 60000)
      );
      await prisma.attendance.update({
        where: { id: att.id },
        data: {
          status: "CHECKED_OUT",
          checkOutAt: now,
          checkOutReason: "SESSION_ENDED",
          checkedOutById: user.id,
          durationMins,
          notes: att.notes || `Session closed by Head (${user.name}).`,
        },
      });
      await prisma.geofenceEvent.create({
        data: {
          sessionId: session.id,
          userId: att.userId,
          eventType: "CHECK_OUT",
          detail: `Logged out when Head (${user.name}) closed session "${session.title}".`,
          isInside: false,
        },
      });
      checkedOutCount++;
    }

    const updated = await prisma.practiceSession.update({
      where: { id: session.id },
      data: {
        status: "COMPLETED",
        closedAt: now,
        endTime: now.toTimeString().slice(0, 5),
      },
      include: { practiceArea: true },
    });

    return NextResponse.json({ session: updated, checkedOutCount });
  } catch (error) {
    console.error("Close session error:", error);
    return NextResponse.json(
      { error: "Failed to close session." },
      { status: 500 }
    );
  }
}
