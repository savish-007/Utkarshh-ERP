import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "stagetrack_session";

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    "stagetrack-dev-secret-change-in-production-c9a8b7d6e5f4"
  );
}

export function getHeadInviteCode(): string {
  return process.env.HEAD_INVITE_CODE || "STAGEHEAD2026";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateQrToken(studentId: string): string {
  const cleanId = studentId
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(-6)
    .padStart(4, "0");
  const rand = crypto.randomBytes(6).toString("hex").toUpperCase();
  return `STG-${cleanId}-${rand}`;
}

export function generateStudentId(prefix = "TH"): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(100, 999);
  const extra = crypto.randomBytes(1).toString("hex").toUpperCase();
  return `${prefix}-${year}-${suffix}${extra}`;
}

interface SessionPayload {
  userId: string;
  role: string;
  exp: number;
}

export function createSessionToken(userId: string, role: string): string {
  const payload: SessionPayload = {
    userId,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days for mobile convenience
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, signature] = parts;
    const expectedSig = crypto
      .createHmac("sha256", getAuthSecret())
      .update(encoded)
      .digest("base64url");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  studentId: true,
  phone: true,
  yearOfStudy: true,
  bio: true,
  qrToken: true,
  qrUpdatedAt: true,
  lastLat: true,
  lastLng: true,
  lastDistanceM: true,
  lastSeenAt: true,
  isInsideZone: true,
  createdAt: true,
} as const;

export async function getCurrentUser() {
  // 1) Support mobile Authorization: Bearer <token>
  const headerStore = await headers();
  const authHeader = headerStore.get("authorization") || "";
  let token: string | undefined;

  if (authHeader.toLowerCase().startsWith("bearer ")) {
    token = authHeader.slice(7).trim();
  }

  // 2) Fallback to web httpOnly session cookie
  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: PUBLIC_USER_SELECT,
  });

  return user;
}

export async function setSessionCookie(
  userId: string,
  role: string
): Promise<string> {
  const token = createSessionToken(userId, role);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return token;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
