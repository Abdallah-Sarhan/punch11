/**
 * The backup text: everything the phone app saved, written as one block of text
 * the person can keep, and read back on the same or another phone.
 */

/** The keys a backup may carry, so an unrelated block of text can never be restored. */
export const BACKUP_KEYS = [
  "lang",
  "templates",
  "plans",
  "extraPlans",
  "wake",
  "reminders",
  "leaves",
  "leaveAllowance",
  "history",
  "prefs",
  "profile",
] as const;

export type BackupKey = (typeof BACKUP_KEYS)[number];

/** Bumped only when an older app would read a newer backup wrongly. */
export const BACKUP_VERSION = 1;

const STAMP = "shiftly.backup";

export interface BackupCounts {
  days: number;
  shifts: number;
  reminders: number;
  leaves: number;
}

export type BackupResult =
  | { ok: true; data: Partial<Record<BackupKey, unknown>>; counts: BackupCounts; savedAt: string }
  | { ok: false; reason: "empty" | "json" | "shape" | "app" | "version" };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function countOf(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

function countsOf(data: Partial<Record<BackupKey, unknown>>): BackupCounts {
  const planned = data.plans;
  const extra = data.extraPlans;
  const days = new Set<string>();
  if (isObject(planned)) for (const key of Object.keys(planned)) days.add(key);
  if (isObject(extra)) for (const key of Object.keys(extra)) days.add(key);
  return {
    days: days.size,
    shifts: countOf(data.templates),
    reminders: countOf(data.reminders),
    leaves: countOf(data.leaves),
  };
}

/** Writes the saved state as backup text, with a stamp the reader checks. */
export function backupText(saved: Record<string, unknown>): string {
  const data: Record<string, unknown> = {};
  for (const key of BACKUP_KEYS) {
    if (key in saved) data[key] = saved[key];
  }
  return JSON.stringify({ app: STAMP, version: BACKUP_VERSION, data }, null, 2);
}

/** Reads backup text, keeping only the keys this app understands. */
export function readBackup(text: string): BackupResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, reason: "empty" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, reason: "json" };
  }
  if (!isObject(parsed)) return { ok: false, reason: "shape" };
  if (parsed.app !== STAMP) return { ok: false, reason: "app" };
  if (typeof parsed.version !== "number" || parsed.version > BACKUP_VERSION) {
    return { ok: false, reason: "version" };
  }
  if (!isObject(parsed.data)) return { ok: false, reason: "shape" };

  const data: Partial<Record<BackupKey, unknown>> = {};
  for (const key of BACKUP_KEYS) {
    const value = parsed.data[key];
    if (value === undefined) continue;
    if (key === "leaveAllowance") {
      if (typeof value === "number" && Number.isFinite(value)) data[key] = value;
      continue;
    }
    if (key === "lang") {
      if (value === "ar" || value === "en") data[key] = value;
      continue;
    }
    if (key === "plans" || key === "extraPlans" || key === "wake" || key === "prefs" || key === "profile") {
      if (isObject(value)) data[key] = value;
      continue;
    }
    if (Array.isArray(value)) data[key] = value;
  }

  return { ok: true, data, counts: countsOf(data), savedAt: new Date().toISOString() };
}
