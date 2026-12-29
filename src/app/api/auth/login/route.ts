import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  PUBLIC_USER_SELECT,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { isHeadEmail } from "@/lib/heads";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Enter email and password." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Automatically promote to HEAD if email was added to the Head allowlist
    let effectiveRole = user.role;
    if (isHeadEmail(email) && user.role !== "HEAD") {
      await prisma.user.update({
        where: { id: user.id },
        data: { role: "HEAD" },
      });
      effectiveRole = "HEAD";
    }

    const token = await setSessionCookie(user.id, effectiveRole);

    const safeUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: PUBLIC_USER_SELECT,
    });

    return NextResponse.json({ user: safeUser, token });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
