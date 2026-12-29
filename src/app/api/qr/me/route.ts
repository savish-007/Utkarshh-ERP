import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildQrPayload, generateQrDataUrl } from "@/lib/qr";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = buildQrPayload(user.qrToken, user.studentId);
    const dataUrl = await generateQrDataUrl(payload);

    return NextResponse.json({
      user,
      payload,
      qrToken: user.qrToken,
      dataUrl,
    });
  } catch (error) {
    console.error("QR me error:", error);
    return NextResponse.json(
      { error: "Failed to generate QR code." },
      { status: 500 }
    );
  }
}
