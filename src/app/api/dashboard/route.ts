import { NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/departments";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeArea = await prisma.practiceArea.findFirst({
      where: { isActive: true },
    });

    const activeSession = await prisma.practiceSession.findFirst({
      where: { status: "ACTIVE" },
      include: {
        practiceArea: true,
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    if (user.role === "HEAD") {
      const allMembers = await prisma.user.findMany({
        where: { role: "MEMBER" },
        select: PUBLIC_USER_SELECT,
        orderBy: [{ department: "asc" }, { name: "asc" }],
      });

      const activeAttendances = activeSession
        ? await prisma.attendance.findMany({
            where: { sessionId: activeSession.id },
            include: { user: { select: PUBLIC_USER_SELECT } },
            orderBy: { checkInAt: "desc" },
          })
        : [];

      // Keep latest status per member in current session
      const latestByUser = new Map<string, (typeof activeAttendances)[number]>();
      for (const a of activeAttendances) {
        if (!latestByUser.has(a.userId)) {
          latestByUser.set(a.userId, a);
        }
      }

      const presentNow = Array.from(latestByUser.values()).filter(
        (a) => a.status === "CHECKED_IN"
      ).length;
      const checkedOutNow = Array.from(latestByUser.values()).filter(
        (a) => a.status === "CHECKED_OUT"
      ).length;
      const autoLoggedOutNow = Array.from(latestByUser.values()).filter(
        (a) => a.status === "AUTO_LOGGED_OUT"
      ).length;

      const departmentBreakdown = DEPARTMENTS.map((dept) => {
        const deptMembers = allMembers.filter((m) => m.department === dept.key);
        const deptPresent = deptMembers.filter(
          (m) => latestByUser.get(m.id)?.status === "CHECKED_IN"
        ).length;
        const deptAutoOut = deptMembers.filter(
          (m) => latestByUser.get(m.id)?.status === "AUTO_LOGGED_OUT"
        ).length;
        return {
          key: dept.key,
          label: dept.label,
          accentHex: dept.accentHex,
          total: deptMembers.length,
          present: deptPresent,
          autoLoggedOut: deptAutoOut,
        };
      });

      const recentEvents = await prisma.geofenceEvent.findMany({
        include: {
          user: {
            select: { id: true, name: true, department: true, studentId: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      });

      const checkInNotifications = recentEvents
        .filter((e) => e.eventType === "CHECK_IN")
        .slice(0, 10);

      const checkOutNotifications = recentEvents
        .filter(
          (e) =>
            e.eventType === "CHECK_OUT" ||
            e.eventType === "AUTO_LOGOUT" ||
            e.eventType === "REJECTED_OUTSIDE"
        )
        .slice(0, 10);

      const totalSessions = await prisma.practiceSession.count();

      return NextResponse.json({
        role: "HEAD",
        user,
        activeArea,
        activeSession,
        stats: {
          totalMembers: allMembers.length,
          presentNow,
          checkedOutNow,
          autoLoggedOutNow,
          notCheckedIn: Math.max(
            0,
            allMembers.length - latestByUser.size
          ),
          totalSessions,
        },
        departmentBreakdown,
        liveMembers: allMembers.map((m) => ({
          ...m,
          currentStatus: latestByUser.get(m.id)?.status ?? "ABSENT",
          currentAttendanceId: latestByUser.get(m.id)?.id ?? null,
        })),
        recentEvents,
        checkInNotifications,
        checkOutNotifications,
      });
    }

    // MEMBER dashboard
    const myAttendances = await prisma.attendance.findMany({
      where: { userId: user.id },
      include: {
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
      },
      orderBy: { checkInAt: "desc" },
      take: 20,
    });

    const currentAttendance = activeSession
      ? myAttendances.find((a) => a.sessionId === activeSession.id) ?? null
      : null;

    const totalSessions = await prisma.practiceSession.count();
    const attendedSessionIds = new Set(myAttendances.map((a) => a.sessionId));
    const totalMinutes = myAttendances.reduce(
      (sum, a) => sum + (a.durationMins ?? 0),
      0
    );
    const autoLogoutCount = myAttendances.filter(
      (a) => a.status === "AUTO_LOGGED_OUT"
    ).length;

    const recentEvents = await prisma.geofenceEvent.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    });

    return NextResponse.json({
      role: "MEMBER",
      user,
      activeArea,
      activeSession,
      currentAttendance,
      stats: {
        sessionsAttended: attendedSessionIds.size,
        totalSessions,
        attendanceRate:
          totalSessions > 0
            ? Math.round((attendedSessionIds.size / totalSessions) * 100)
            : 0,
        totalHours: Math.round((totalMinutes / 60) * 10) / 10,
        autoLogoutCount,
      },
      history: myAttendances,
      recentEvents,
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard." },
      { status: 500 }
    );
  }
}
