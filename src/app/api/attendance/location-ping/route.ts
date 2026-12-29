import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { checkGeofence, isValidCoordinate } from "@/lib/geofence";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const isSimulated = current.role === "HEAD" ? Boolean(body.isSimulated) : false;

    if (!isValidCoordinate(lat, lng)) {
      return NextResponse.json(
        { error: "Valid latitude and longitude coordinates are required." },
        { status: 400 }
      );
    }

    let targetUserId = current.id;
    if (typeof body.userId === "string" && body.userId.trim()) {
      if (current.role !== "HEAD" && body.userId !== current.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      targetUserId = body.userId;
    }

    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: PUBLIC_USER_SELECT,
    });

    if (!target) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    const activeArea = await prisma.practiceArea.findFirst({
      where: { isActive: true },
    });

    if (!activeArea) {
      return NextResponse.json(
        { error: "No active practice area configured." },
        { status: 404 }
      );
    }

    const geo = checkGeofence(
      activeArea.latitude,
      activeArea.longitude,
      activeArea.radiusMeters,
      lat,
      lng
    );
    const now = new Date();

    const updatedUser = await prisma.user.update({
      where: { id: target.id },
      data: {
        lastLat: lat,
        lastLng: lng,
        lastDistanceM: geo.distanceMeters,
        lastSeenAt: now,
        isInsideZone: geo.isInside,
      },
      select: PUBLIC_USER_SELECT,
    });

    const activeSession = await prisma.practiceSession.findFirst({
      where: { status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
    });

    let autoLoggedOut = false;
    let updatedAttendance = null;

    if (activeSession) {
      const openAttendance = await prisma.attendance.findFirst({
        where: {
          sessionId: activeSession.id,
          userId: target.id,
          status: "CHECKED_IN",
        },
        orderBy: { checkInAt: "desc" },
      });

      if (openAttendance && !geo.isInside && activeArea.autoLogoutEnabled) {
        const durationMins = Math.max(
          1,
          Math.round((now.getTime() - openAttendance.checkInAt.getTime()) / 60000)
        );
        updatedAttendance = await prisma.attendance.update({
          where: { id: openAttendance.id },
          data: {
            status: "AUTO_LOGGED_OUT",
            checkOutAt: now,
            checkOutLat: lat,
            checkOutLng: lng,
            checkOutDistanceM: geo.distanceMeters,
            checkOutReason: "EXITED_GEOFENCE",
            durationMins,
            notes: `Auto-logged out ${isSimulated ? "(GPS test)" : "(live GPS)"}: ${geo.distanceMeters}m from ${activeArea.name} (limit ${activeArea.radiusMeters}m).`,
          },
        });
        autoLoggedOut = true;

        await prisma.geofenceEvent.create({
          data: {
            sessionId: activeSession.id,
            userId: target.id,
            eventType: "AUTO_LOGOUT",
            latitude: lat,
            longitude: lng,
            distanceMeters: geo.distanceMeters,
            isInside: false,
            detail: `${target.name} moved outside ${activeArea.name} (${geo.distanceMeters}m > ${activeArea.radiusMeters}m). Automatically logged out!`,
          },
        });
      } else {
        await prisma.geofenceEvent.create({
          data: {
            sessionId: activeSession.id,
            userId: target.id,
            eventType: geo.isInside ? "PING_INSIDE" : "PING_OUTSIDE",
            latitude: lat,
            longitude: lng,
            distanceMeters: geo.distanceMeters,
            isInside: geo.isInside,
            detail: `${isSimulated ? "Simulated" : "Live"} GPS ping: ${geo.distanceMeters}m from ${activeArea.name} (${geo.isInside ? "INSIDE zone" : "OUTSIDE zone"}).`,
          },
        });
      }
    }

    return NextResponse.json({
      user: updatedUser,
      area: activeArea,
      distanceMeters: geo.distanceMeters,
      isInside: geo.isInside,
      marginMeters: geo.marginMeters,
      autoLoggedOut,
      attendance: updatedAttendance,
    });
  } catch (error) {
    console.error("Location ping error:", error);
    return NextResponse.json(
      { error: "Failed to record GPS location." },
      { status: 500 }
    );
  }
}
