import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { isValidDepartment } from "@/lib/departments";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (actor.role !== "HEAD") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const data: Record<string, string | null> = {};

    if (typeof body.department === "string") {
      const dept = body.department.trim().toUpperCase();
      if (dept === "ALL" || isValidDepartment(dept)) {
        data.department = dept;
      } else {
        return NextResponse.json(
          { error: "Invalid department role." },
          { status: 400 }
        );
      }
    }

    if (body.role === "HEAD" || body.role === "MEMBER") {
      data.role = body.role;
    }

    if (typeof body.yearOfStudy === "string") {
      data.yearOfStudy = body.yearOfStudy.trim() || null;
    }

    if (typeof body.phone === "string") {
      data.phone = body.phone.trim() || null;
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: PUBLIC_USER_SELECT,
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Update member error:", error);
    return NextResponse.json(
      { error: "Failed to update member." },
      { status: 500 }
    );
  }
}
