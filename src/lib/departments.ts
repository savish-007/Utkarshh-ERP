export type DepartmentKey =
  | "SET"
  | "PROPERTY"
  | "COSTUME"
  | "MAKEUP"
  | "INSTRUMENTS"
  | "SOCIAL_MEDIA";

export type UserRole = "HEAD" | "MEMBER";

export interface DepartmentMeta {
  key: DepartmentKey;
  label: string;
  shortLabel: string;
  description: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  dotColor: string;
  accentHex: string;
}

export const DEPARTMENTS: DepartmentMeta[] = [
  {
    key: "SET",
    label: "Set",
    shortLabel: "Set",
    description: "Stage flats, backdrops, carpentry, rigging & lighting cues",
    badgeBg: "bg-indigo-50",
    badgeText: "text-indigo-800",
    badgeBorder: "border-indigo-200",
    dotColor: "bg-indigo-600",
    accentHex: "#4338CA",
  },
  {
    key: "PROPERTY",
    label: "Property",
    shortLabel: "Props",
    description: "Hand props, furniture inventory, stage resets & cue tables",
    badgeBg: "bg-amber-50",
    badgeText: "text-amber-800",
    badgeBorder: "border-amber-200",
    dotColor: "bg-amber-600",
    accentHex: "#B45309",
  },
  {
    key: "COSTUME",
    label: "Costume",
    shortLabel: "Costume",
    description: "Wardrobe design, fittings, quick changes & garment care",
    badgeBg: "bg-fuchsia-50",
    badgeText: "text-fuchsia-800",
    badgeBorder: "border-fuchsia-200",
    dotColor: "bg-fuchsia-600",
    accentHex: "#A21CAF",
  },
  {
    key: "MAKEUP",
    label: "Makeup",
    shortLabel: "Makeup",
    description: "Stage makeup, character prosthetics, hair & touch-ups",
    badgeBg: "bg-rose-50",
    badgeText: "text-rose-800",
    badgeBorder: "border-rose-200",
    dotColor: "bg-rose-600",
    accentHex: "#BE123C",
  },
  {
    key: "INSTRUMENTS",
    label: "Instruments",
    shortLabel: "Instruments",
    description: "Live music, percussion, background score & sound cues",
    badgeBg: "bg-teal-50",
    badgeText: "text-teal-800",
    badgeBorder: "border-teal-200",
    dotColor: "bg-teal-600",
    accentHex: "#0F766E",
  },
  {
    key: "SOCIAL_MEDIA",
    label: "Social Media",
    shortLabel: "Social Media",
    description: "Reels, photography, posters, publicity & backstage coverage",
    badgeBg: "bg-sky-50",
    badgeText: "text-sky-800",
    badgeBorder: "border-sky-200",
    dotColor: "bg-sky-600",
    accentHex: "#0369A1",
  },
];

export const DEPARTMENT_KEYS = DEPARTMENTS.map((d) => d.key);

export function isValidDepartment(value: string): value is DepartmentKey {
  return DEPARTMENT_KEYS.includes(value as DepartmentKey);
}

export function getDepartmentMeta(key: string): DepartmentMeta {
  const found = DEPARTMENTS.find((d) => d.key === key);
  if (found) return found;
  return {
    key: "SET",
    label: key === "ALL" ? "All Departments" : key,
    shortLabel: key === "ALL" ? "All Depts" : key,
    description: "Oversees all theater club departments and rehearsals",
    badgeBg: "bg-stone-900",
    badgeText: "text-stone-50",
    badgeBorder: "border-stone-800",
    dotColor: "bg-amber-400",
    accentHex: "#1C1917",
  };
}

export const YEAR_OPTIONS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "Postgraduate",
];

export function formatAttendanceStatus(status: string): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "CHECKED_IN":
      return {
        label: "Present (In Hall)",
        classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "CHECKED_OUT":
      return {
        label: "Logged Out",
        classes: "bg-stone-100 text-stone-700 border-stone-200",
      };
    case "AUTO_LOGGED_OUT":
      return {
        label: "Auto-Exited Area",
        classes: "bg-red-50 text-red-800 border-red-200",
      };
    default:
      return {
        label: status,
        classes: "bg-stone-100 text-stone-600 border-stone-200",
      };
  }
}

export function formatCheckoutReason(reason: string | null | undefined): string {
  switch (reason) {
    case "EXITED_GEOFENCE":
      return "Left practice building area";
    case "HEAD_MANUAL":
      return "Logged out by Head";
    case "SESSION_ENDED":
      return "Rehearsal session closed";
    case "QR_SCAN_OUT":
      return "QR exit scan by Head";
    case "MEMBER_SELF":
      return "Member checked out";
    default:
      return reason ? reason : "—";
  }
}

export function formatDuration(mins: number | null | undefined): string {
  if (mins === null || mins === undefined) return "Active";
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
