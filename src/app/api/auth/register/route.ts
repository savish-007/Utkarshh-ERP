import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateQrToken,
  generateStudentId,
  hashPassword,
  PUBLIC_USER_SELECT,
  setSessionCookie,
} from "@/lib/auth";
import { isValidDepartment } from "@/lib/departments";
import { isHeadEmail } from "@/lib/heads";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const rawDept =
      typeof body.department === "string"
        ? body.department.trim().toUpperCase()
        : "";
    const phone =
      typeof body.phone === "string" ? body.phone.trim() || null : null;
    const yearOfStudy =
      typeof body.yearOfStudy === "string"
        ? body.yearOfStudy.trim() || null : null;

    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Enter full name." }, { status: 400 });
    }

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Enter valid email." }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be 6+ characters." },
        { status: 400 }
      );
    }

    if (!isValidDepartment(rawDept)) {
      return NextResponse.json(
        { error: "Select your role." },
        { status: 400 }
      );
    }

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return NextResponse.json(
        { error: "Email already registered." },
        { status: 409 }
      );
    }

    // Silently assign HEAD role only if email is on the configured Head allowlist
    const role = isHeadEmail(email) ? "HEAD" : "MEMBER";
    let studentId = generateStudentId(role === "HEAD" ? "HD" : "TH");
    while (await prisma.user.findUnique({ where: { studentId } })) {
      studentId = generateStudentId(role === "HEAD" ? "HD" : "TH");
    }

    const qrToken = generateQrToken(studentId);
    const activeArea = await prisma.practiceArea.findFirst({
      where: { isActive: true },
    });

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        role,
        department: rawDept,
        studentId,
        phone,
        yearOfStudy,
        bio: null,
        qrToken,
        lastLat: activeArea ? activeArea.latitude : null,
        lastLng: activeArea ? activeArea.longitude : null,
        lastDistanceM: activeArea ? 0 : null,
        isInsideZone: false,
      },
      select: PUBLIC_USER_SELECT,
    });

    const token = await setSessionCookie(user.id, user.role);
    return NextResponse.json({ user, token }, { status: 201 });
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Registration failed." },
      { status: 500 }
    );
  }
}
