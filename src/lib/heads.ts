/**
 * Centralized Head email allowlist.
 * In production, ONLY emails listed in the HEAD_EMAILS environment variable
 * (comma-separated) receive Head/Admin privileges.
 * In local development, fallback demo emails are also allowed if HEAD_EMAILS is unset.
 */
const DEV_ONLY_HEAD_EMAILS = [
  "head@stagetrack.edu",
  "sethead@stagetrack.edu",
];

export function getHeadEmails(): Set<string> {
  const envRaw = process.env.HEAD_EMAILS || "";
  const fromEnv = envRaw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (process.env.NODE_ENV === "production") {
    return new Set(fromEnv);
  }

  return new Set([
    ...DEV_ONLY_HEAD_EMAILS.map((e) => e.trim().toLowerCase()),
    ...fromEnv,
  ]);
}

export function isHeadEmail(email: string): boolean {
  return getHeadEmails().has(email.trim().toLowerCase());
}
