import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, PUBLIC_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildQrPayload, generateQrDataUrl } from "@/lib/qr";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { userId } = await context.params;
    if (current.role !== "HEAD" && current.id !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: PUBLIC_USER_SELECT,
    });

    if (!target) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    const payload = buildQrPayload(target.qrToken, target.studentId);
    const dataUrl = await generateQrDataUrl(payload);

    return NextResponse.json({
      user: target,
      payload,
      qrToken: target.qrToken,
      dataUrl,
    });
  } catch (error) {
    console.error("QR fetch error:", error);
    return NextResponse.json(
      { error: "Failed to load QR code." },
      { status: 500 }
    );
  }
}
