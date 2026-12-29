import QRCode from "qrcode";

/**
 * Encodes a member's QR payload into a JSON string that works cleanly with our scanner
 * while also allowing raw STG-... tokens.
 */
export function buildQrPayload(qrToken: string, studentId: string): string {
  return JSON.stringify({
    app: "STAGETRACK_ERP",
    v: 1,
    token: qrToken,
    sid: studentId,
  });
}

/**
 * Parses either a JSON payload produced by buildQrPayload or a raw STG-... token.
 */
export function extractQrToken(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as { token?: unknown };
      if (typeof parsed.token === "string" && parsed.token.trim().length >= 4) {
        return parsed.token.trim().toUpperCase();
      }
    } catch {
      return null;
    }
  }

  return trimmed.toUpperCase();
}

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 360,
    color: {
      dark: "#16161B",
      light: "#FFFFFF",
    },
  });
}
