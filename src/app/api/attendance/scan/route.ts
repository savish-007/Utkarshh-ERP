import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { checkGeofence, isValidCoordinate } from "@/lib/geofence";
import { prisma } from "@/lib/prisma";
import { extractQrToken } from "@/lib/qr";

export async function POST(req: NextRequest) {
  try {
    const head = await getCurrentUser();
    if (!head) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (head.role !== "HEAD") {
      return NextResponse.json(
        { error: "Only Theater Club Heads can scan QR codes for attendance." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rawQr = typeof body.qrRaw === "string" ? body.qrRaw : "";
    const mode =
      body.mode === "CHECK_IN" || body.mode === "CHECK_OUT"
        ? body.mode
        : "AUTO";
    const notes =
      typeof body.notes === "string" ? body.notes.trim() || null : null;

    const token = extractQrToken(rawQr);
    if (!token) {
      return NextResponse.json(
        { error: "Invalid or empty QR code data." },
        { status: 400 }
      );
    }

    const member = await prisma.user.findFirst({
      where: {
        OR: [{ qrToken: token }, { studentId: token }],
      },
      select: PUBLIC_USER_SELECT,
    });

    if (!member) {
      return NextResponse.json(
        {
          error:
            "No club member found matching this QR code. It may be invalid or regenerated.",
        },
        { status: 404 }
      );
    }

    const activeSession = await prisma.practiceSession.findFirst({
      where: { status: "ACTIVE" },
      include: { practiceArea: true },
      orderBy: { createdAt: "desc" },
    });

    if (!activeSession) {
      return NextResponse.json(
        {
          error:
            "No active practice session is running. Start a rehearsal session from the Dashboard first.",
        },
        { status: 400 }
      );
    }

    const area = activeSession.practiceArea;

    // Resolve member's GPS coordinates:
    // Prefer explicit override coordinates sent by scanner (for live device GPS or demo simulation),
    // otherwise fall back to member's latest recorded GPS ping.
    let memberLat: number | null = null;
    let memberLng: number | null = null;
    const providedLat =
      body.memberLat !== undefined && body.memberLat !== null
        ? Number(body.memberLat)
        : NaN;
    const providedLng =
      body.memberLng !== undefined && body.memberLng !== null
        ? Number(body.memberLng)
        : NaN;

    if (body.useMemberLastLocation) {
      memberLat = member.lastLat;
      memberLng = member.lastLng;
    } else if (isValidCoordinate(providedLat, providedLng)) {
      memberLat = providedLat;
      memberLng = providedLng;
    } else if (member.lastLat !== null && member.lastLng !== null) {
      memberLat = member.lastLat;
      memberLng = member.lastLng;
    }

    // Check if member currently has an active check-in in this session
    const openAttendance = await prisma.attendance.findFirst({
      where: {
        sessionId: activeSession.id,
        userId: member.id,
        status: "CHECKED_IN",
      },
      orderBy: { checkInAt: "desc" },
    });

    const shouldCheckOut =
      mode === "CHECK_OUT" || (mode === "AUTO" && Boolean(openAttendance));

    if (shouldCheckOut) {
      if (!openAttendance) {
        return NextResponse.json(
          {
            error: `${member.name} is not currently checked in to this session.`,
          },
          { status: 400 }
        );
      }

      const now = new Date();
      const durationMins = Math.max(
        1,
        Math.round((now.getTime() - openAttendance.checkInAt.getTime()) / 60000)
      );

      let outDist: number | null = null;
      let isInside = member.isInsideZone;
      if (memberLat !== null && memberLng !== null) {
        const geo = checkGeofence(
          area.latitude,
          area.longitude,
          area.radiusMeters,
          memberLat,
          memberLng
        );
        outDist = geo.distanceMeters;
        isInside = geo.isInside;
      }

      const updated = await prisma.attendance.update({
        where: { id: openAttendance.id },
        data: {
          status: "CHECKED_OUT",
          checkOutAt: now,
          checkOutLat: memberLat,
          checkOutLng: memberLng,
          checkOutDistanceM: outDist,
          checkOutReason: "QR_SCAN_OUT",
          checkedOutById: head.id,
          durationMins,
          notes: notes ?? openAttendance.notes,
        },
        include: {
          user: { select: PUBLIC_USER_SELECT },
          session: { include: { practiceArea: true } },
        },
      });

      await prisma.geofenceEvent.create({
        data: {
          sessionId: activeSession.id,
          userId: member.id,
          eventType: "CHECK_OUT",
          latitude: memberLat,
          longitude: memberLng,
          distanceMeters: outDist,
          isInside,
          detail: `QR exit scan completed by Head (${head.name}) after ${durationMins} min.`,
        },
      });

      return NextResponse.json({
        action: "CHECKED_OUT",
        attendance: updated,
        member,
        distanceMeters: outDist,
        radiusMeters: area.radiusMeters,
        message: `${member.name} logged out (${durationMins} mins recorded).`,
      });
    }

    // CHECK-IN flow: strictly require coordinates inside practice area geofence
    if (memberLat === null || memberLng === null) {
      return NextResponse.json(
        {
          error: `${member.name} has no GPS location reading yet. Share GPS location or select a location mode in the scanner.`,
          code: "NO_LOCATION",
          member,
        },
        { status: 400 }
      );
    }

    const geo = checkGeofence(
      area.latitude,
      area.longitude,
      area.radiusMeters,
      memberLat,
      memberLng
    );

    // Save member's latest position
    await prisma.user.update({
      where: { id: member.id },
      data: {
        lastLat: memberLat,
        lastLng: memberLng,
        lastDistanceM: geo.distanceMeters,
        lastSeenAt: new Date(),
        isInsideZone: geo.isInside,
      },
    });

    if (!geo.isInside) {
      await prisma.geofenceEvent.create({
        data: {
          sessionId: activeSession.id,
          userId: member.id,
          eventType: "REJECTED_OUTSIDE",
          latitude: memberLat,
          longitude: memberLng,
          distanceMeters: geo.distanceMeters,
          isInside: false,
          detail: `Attendance blocked! ${member.name} is ${geo.distanceMeters}m from ${area.name} (allowed radius: ${area.radiusMeters}m).`,
        },
      });

      return NextResponse.json(
        {
          error: `Attendance denied — ${member.name} is OUTSIDE the practice area (${geo.distanceMeters}m away, max ${area.radiusMeters}m allowed).`,
          code: "OUTSIDE_GEOFENCE",
          distanceMeters: geo.distanceMeters,
          radiusMeters: area.radiusMeters,
          member,
          areaName: area.name,
        },
        { status: 403 }
      );
    }

    if (openAttendance) {
      return NextResponse.json(
        {
          action: "ALREADY_CHECKED_IN",
          attendance: openAttendance,
          member,
          distanceMeters: geo.distanceMeters,
          radiusMeters: area.radiusMeters,
          message: `${member.name} is already marked present in this session.`,
        },
        { status: 200 }
      );
    }

    const attendance = await prisma.attendance.create({
      data: {
        sessionId: activeSession.id,
        userId: member.id,
        department: member.department,
        status: "CHECKED_IN",
        checkInLat: memberLat,
        checkInLng: memberLng,
        checkInDistanceM: geo.distanceMeters,
        checkInMethod: "QR_SCAN",
        notes,
      },
      include: {
        user: { select: PUBLIC_USER_SELECT },
        session: { include: { practiceArea: true } },
      },
    });

    await prisma.geofenceEvent.create({
      data: {
        sessionId: activeSession.id,
        userId: member.id,
        eventType: "CHECK_IN",
        latitude: memberLat,
        longitude: memberLng,
        distanceMeters: geo.distanceMeters,
        isInside: true,
        detail: `QR attendance marked inside ${area.name} (${geo.distanceMeters}m / ${area.radiusMeters}m) by Head (${head.name}).`,
      },
    });

    return NextResponse.json(
      {
        action: "CHECKED_IN",
        attendance,
        member,
        distanceMeters: geo.distanceMeters,
        radiusMeters: area.radiusMeters,
        message: `${member.name} marked PRESENT (${geo.distanceMeters}m inside ${area.name}).`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Scan error:", error);
    return NextResponse.json(
      { error: "Failed to process QR attendance scan." },
      { status: 500 }
    );
  }
}
