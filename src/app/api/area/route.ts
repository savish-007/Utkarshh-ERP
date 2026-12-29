import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkGeofence, isValidCoordinate } from "@/lib/geofence";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const area = await prisma.practiceArea.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: "desc" },
    });

    if (!area) {
      return NextResponse.json(
        { error: "No practice area configured yet." },
        { status: 404 }
      );
    }

    return NextResponse.json({ area });
  } catch (error) {
    console.error("Get area error:", error);
    return NextResponse.json(
      { error: "Failed to load practice area." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role !== "HEAD") {
      return NextResponse.json(
        { error: "Only Theater Club Heads can edit the practice area map." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const building =
      typeof body.building === "string" ? body.building.trim() : "";
    const campus =
      typeof body.campus === "string"
        ? body.campus.trim()
        : "Main College Campus";
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const radiusMeters = Math.round(Number(body.radiusMeters));
    const autoLogoutEnabled =
      typeof body.autoLogoutEnabled === "boolean"
        ? body.autoLogoutEnabled
        : true;
    const graceSeconds = Math.max(
      0,
      Math.min(120, Math.round(Number(body.graceSeconds ?? 10)))
    );

    if (!name || !building) {
      return NextResponse.json(
        { error: "Practice area name and building label are required." },
        { status: 400 }
      );
    }

    if (!isValidCoordinate(latitude, longitude)) {
      return NextResponse.json(
        { error: "Invalid latitude or longitude coordinates." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(radiusMeters) || radiusMeters < 15 || radiusMeters > 2000) {
      return NextResponse.json(
        { error: "Geofence radius must be between 15m and 2000m." },
        { status: 400 }
      );
    }

    const existing = await prisma.practiceArea.findFirst({
      where: { isActive: true },
    });

    const area = existing
      ? await prisma.practiceArea.update({
          where: { id: existing.id },
          data: {
            name,
            building,
            campus,
            latitude,
            longitude,
            radiusMeters,
            autoLogoutEnabled,
            graceSeconds,
          },
        })
      : await prisma.practiceArea.create({
          data: {
            name,
            building,
            campus,
            latitude,
            longitude,
            radiusMeters,
            autoLogoutEnabled,
            graceSeconds,
            isActive: true,
          },
        });

    // Recompute distance status for users who have a recorded GPS location
    const trackedUsers = await prisma.user.findMany({
      where: {
        lastLat: { not: null },
        lastLng: { not: null },
      },
      select: { id: true, lastLat: true, lastLng: true },
    });

    for (const u of trackedUsers) {
      if (u.lastLat !== null && u.lastLng !== null) {
        const result = checkGeofence(
          area.latitude,
          area.longitude,
          area.radiusMeters,
          u.lastLat,
          u.lastLng
        );
        await prisma.user.update({
          where: { id: u.id },
          data: {
            lastDistanceM: result.distanceMeters,
            isInsideZone: result.isInside,
          },
        });
      }
    }

    return NextResponse.json({ area });
  } catch (error) {
    console.error("Update area error:", error);
    return NextResponse.json(
      { error: "Failed to save practice area settings." },
      { status: 500 }
    );
  }
}
