import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const notes =
      typeof body.notes === "string" ? body.notes.trim() || null : null;
    const now = new Date();

    // Bulk logout all currently present members (HEAD only)
    if (body.bulkAll) {
      if (actor.role !== "HEAD") {
        return NextResponse.json(
          { error: "Only Heads can perform bulk logout." },
          { status: 403 }
        );
      }

      const activeSession = body.sessionId
        ? await prisma.practiceSession.findUnique({
            where: { id: String(body.sessionId) },
          })
        : await prisma.practiceSession.findFirst({
            where: { status: "ACTIVE" },
            orderBy: { createdAt: "desc" },
          });

      if (!activeSession) {
        return NextResponse.json(
          { error: "No active session found." },
          { status: 404 }
        );
      }

      const openRecords = await prisma.attendance.findMany({
        where: {
          sessionId: activeSession.id,
          status: "CHECKED_IN",
        },
      });

      let count = 0;
      for (const att of openRecords) {
        const durationMins = Math.max(
          1,
          Math.round((now.getTime() - att.checkInAt.getTime()) / 60000)
        );
        await prisma.attendance.update({
          where: { id: att.id },
          data: {
            status: "CHECKED_OUT",
            checkOutAt: now,
            checkOutReason: "HEAD_MANUAL",
            checkedOutById: actor.id,
            durationMins,
            notes: notes || `Bulk logged out by Head (${actor.name}).`,
          },
        });
        await prisma.geofenceEvent.create({
          data: {
            sessionId: activeSession.id,
            userId: att.userId,
            eventType: "CHECK_OUT",
            isInside: false,
            detail: `Bulk logged out by Head (${actor.name}).${notes ? ` Note: ${notes}` : ""}`,
          },
        });
        count++;
      }

      return NextResponse.json({ count, message: `Logged out ${count} member(s).` });
    }

    // Single member logout (Head can log out anyone; Member can log out self)
    const attendanceId =
      typeof body.attendanceId === "string" ? body.attendanceId : "";
    const userId = typeof body.userId === "string" ? body.userId : "";

    let attendance = attendanceId
      ? await prisma.attendance.findUnique({
          where: { id: attendanceId },
          include: { user: { select: PUBLIC_USER_SELECT } },
        })
      : null;

    if (!attendance && userId) {
      const activeSession = await prisma.practiceSession.findFirst({
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
      });
      if (activeSession) {
        attendance = await prisma.attendance.findFirst({
          where: {
            sessionId: activeSession.id,
            userId,
            status: "CHECKED_IN",
          },
          include: { user: { select: PUBLIC_USER_SELECT } },
          orderBy: { checkInAt: "desc" },
        });
      }
    }

    if (!attendance) {
      return NextResponse.json(
        { error: "Active check-in record not found." },
        { status: 404 }
      );
    }

    if (actor.role !== "HEAD" && attendance.userId !== actor.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (attendance.status !== "CHECKED_IN") {
      return NextResponse.json(
        { error: "This member is already logged out." },
        { status: 400 }
      );
    }

    const durationMins = Math.max(
      1,
      Math.round((now.getTime() - attendance.checkInAt.getTime()) / 60000)
    );
    const reason =
      actor.role === "HEAD" ? "HEAD_MANUAL" : "MEMBER_SELF";

    const updated = await prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        status: "CHECKED_OUT",
        checkOutAt: now,
        checkOutLat: attendance.user.lastLat,
        checkOutLng: attendance.user.lastLng,
        checkOutDistanceM: attendance.user.lastDistanceM,
        checkOutReason: reason,
        checkedOutById: actor.role === "HEAD" ? actor.id : null,
        durationMins,
        notes: notes ?? attendance.notes,
      },
      include: { user: { select: PUBLIC_USER_SELECT } },
    });

    await prisma.geofenceEvent.create({
      data: {
        sessionId: attendance.sessionId,
        userId: attendance.userId,
        eventType: "CHECK_OUT",
        latitude: attendance.user.lastLat,
        longitude: attendance.user.lastLng,
        distanceMeters: attendance.user.lastDistanceM,
        isInside: attendance.user.isInsideZone,
        detail:
          actor.role === "HEAD"
            ? `Manually logged out by Head (${actor.name}).${notes ? ` Reason: ${notes}` : ""}`
            : `Member checked out voluntarily (${durationMins}m).`,
      },
    });

    return NextResponse.json({
      attendance: updated,
      message: `${attendance.user.name} logged out (${durationMins}m).`,
    });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json(
      { error: "Failed to log out member." },
      { status: 500 }
    );
  }
}
