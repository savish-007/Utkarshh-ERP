import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { isValidDepartment } from "@/lib/departments";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const data: Record<string, string | null> = {};

    if (typeof body.name === "string" && body.name.trim().length >= 2) {
      data.name = body.name.trim();
    }
    if (typeof body.phone === "string") {
      data.phone = body.phone.trim() || null;
    }
    if (typeof body.yearOfStudy === "string") {
      data.yearOfStudy = body.yearOfStudy.trim() || null;
    }
    if (typeof body.bio === "string") {
      data.bio = body.bio.trim() || null;
    }
    if (typeof body.department === "string") {
      const dept = body.department.trim().toUpperCase();
      if (user.role === "HEAD" && dept === "ALL") {
        data.department = "ALL";
      } else if (isValidDepartment(dept)) {
        data.department = dept;
      } else {
        return NextResponse.json(
          { error: "Invalid department role selected." },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
      select: PUBLIC_USER_SELECT,
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
