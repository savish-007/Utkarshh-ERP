import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const sessions = await prisma.practiceSession.findMany({
      include: {
        practiceArea: true,
        createdBy: { select: { id: true, name: true, department: true } },
        attendances: {
          select: { id: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    const formatted = sessions.map((s) => ({
      id: s.id,
      title: s.title,
      date: s.date,
      startTime: s.startTime,
      endTime: s.endTime,
      status: s.status,
      notes: s.notes,
      createdAt: s.createdAt,
      closedAt: s.closedAt,
      practiceArea: s.practiceArea,
      createdBy: s.createdBy,
      counts: {
        total: s.attendances.length,
        checkedIn: s.attendances.filter((a) => a.status === "CHECKED_IN").length,
        checkedOut: s.attendances.filter((a) => a.status === "CHECKED_OUT").length,
        autoLoggedOut: s.attendances.filter((a) => a.status === "AUTO_LOGGED_OUT")
          .length,
      },
    }));

    return NextResponse.json({ sessions: formatted });
  } catch (error) {
    console.error("List sessions error:", error);
    return NextResponse.json(
      { error: "Failed to load sessions." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role !== "HEAD") {
      return NextResponse.json(
        { error: "Only Heads can start a rehearsal session." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const notes =
      typeof body.notes === "string" ? body.notes.trim() || null : null;
    const now = new Date();
    const date =
      typeof body.date === "string" && body.date.trim()
        ? body.date.trim()
        : now.toISOString().slice(0, 10);
    const startTime =
      typeof body.startTime === "string" && body.startTime.trim()
        ? body.startTime.trim()
        : now.toTimeString().slice(0, 5);

    if (!title || title.length < 3) {
      return NextResponse.json(
        { error: "Please enter a rehearsal session title." },
        { status: 400 }
      );
    }

    const activeArea = await prisma.practiceArea.findFirst({
      where: { isActive: true },
    });
    if (!activeArea) {
      return NextResponse.json(
        { error: "Please configure a Practice Area before starting a session." },
        { status: 400 }
      );
    }

    // Close any previous active sessions and log out remaining checked-in members
    const activeSessions = await prisma.practiceSession.findMany({
      where: { status: "ACTIVE" },
      include: {
        attendances: {
          where: { status: "CHECKED_IN" },
        },
      },
    });

    for (const prev of activeSessions) {
      for (const att of prev.attendances) {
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
          },
        });
      }
      await prisma.practiceSession.update({
        where: { id: prev.id },
        data: {
          status: "COMPLETED",
          closedAt: now,
          endTime: now.toTimeString().slice(0, 5),
        },
      });
    }

    const session = await prisma.practiceSession.create({
      data: {
        title,
        practiceAreaId: activeArea.id,
        createdById: user.id,
        date,
        startTime,
        notes,
        status: "ACTIVE",
      },
      include: {
        practiceArea: true,
        createdBy: { select: { id: true, name: true, department: true } },
      },
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error("Create session error:", error);
    return NextResponse.json(
      { error: "Failed to start rehearsal session." },
      { status: 500 }
    );
  }
}
