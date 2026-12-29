// Reading a photographed schedule: validating the upload, matching the person's
// row, turning extracted shift codes into editable planner days, and preparing
// the confirmation payload. Pure functions, no react-native imports, so
// `bun test` can run them.

import { isWorkingKind, type DayPlan, type ShiftTemplate } from "./plan";
import { codeShift, templateFor } from "./roster";

export const ALLOWED_UPLOAD_TYPES = [
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/pdf",
] as const;

export type UploadContentType = (typeof ALLOWED_UPLOAD_TYPES)[number];

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const LOW_CONFIDENCE_THRESHOLD = 0.7;

export interface ExtractedDay {
  date: string;
  code: string;
  confidence: number | null;
}

export interface ExtractedEmployee {
  name: string;
  identifier: string | null;
  days: ExtractedDay[];
}

export interface KnownCode {
  code: string;
  /** "HH:MM" */
  start: string;
  /** "HH:MM" */
  end: string;
}

export interface ReviewRow {
  date: string;
  code: string;
  confidence: number | null;
  off: boolean;
  templateId: string;
  /** Minutes after midnight, when the row specifies hours different from the template. */
  start?: number;
  end?: number;
  /** True when the code came from the account's saved mappings or a recognized roster code. */
  matchedKnown: boolean;
}

export type UploadMetaResult =
  | { ok: true; filename: string; contentType: UploadContentType; size: number }
  | { ok: false; reason: "type" | "size" };

const EXT_TO_TYPE: Record<string, UploadContentType> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
};

const TYPE_TO_EXT: Record<UploadContentType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

function isAllowedType(value: string): value is UploadContentType {
  return (ALLOWED_UPLOAD_TYPES as readonly string[]).includes(value);
}

/** Validates a picked photo or PDF and normalizes its filename and MIME type for upload. */
export function inferUploadMeta(input: {
  filename?: string | null;
  mimeType?: string | null;
  size?: number | null;
}): UploadMetaResult {
  const rawMime = (input.mimeType ?? "").trim().toLowerCase();
  const normalizedMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const rawName = (input.filename ?? "").trim();
  const extMatch = /\.([a-z0-9]+)$/i.exec(rawName);
  const ext = extMatch ? extMatch[1].toLowerCase() : "";

  let contentType: UploadContentType | null = null;
  if (isAllowedType(normalizedMime)) contentType = normalizedMime;
  else if (ext && ext in EXT_TO_TYPE) contentType = EXT_TO_TYPE[ext];
  if (!contentType) return { ok: false, reason: "type" };

  const size = typeof input.size === "number" && Number.isFinite(input.size) && input.size > 0 ? Math.round(input.size) : 0;
  if (size > MAX_UPLOAD_BYTES) return { ok: false, reason: "size" };

  const safeBase = rawName
    ? rawName.replace(/[^a-zA-Z0-9.\-_]/g, "_")
    : `schedule.${TYPE_TO_EXT[contentType]}`;
  const filename = safeBase.includes(".") ? safeBase : `${safeBase}.${TYPE_TO_EXT[contentType]}`;

  return { ok: true, filename, contentType, size };
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Finds the person's own row in the extracted employees, preferring staff number then roster name. */
export function matchEmployeeIndex(
  employees: readonly ExtractedEmployee[],
  profile: { name?: string; rosterName?: string; staffNumber?: string },
): number | null {
  if (!employees.length) return null;

  const staffNumber = normalizeText(profile.staffNumber ?? "");
  if (staffNumber) {
    const byId = employees.findIndex((e) => normalizeText(e.identifier ?? "") === staffNumber);
    if (byId >= 0) return byId;
  }

  const wanted = [profile.rosterName ?? "", profile.name ?? ""]
    .map(normalizeText)
    .filter(Boolean);
  if (!wanted.length) return null;

  const exact = employees.findIndex((e) => wanted.includes(normalizeText(e.name)));
  if (exact >= 0) return exact;

  const partial = employees.findIndex((e) => {
    const written = normalizeText(e.name);
    if (!written) return false;
    return wanted.some((w) => written.includes(w) || w.includes(written));
  });
  return partial >= 0 ? partial : null;
}

/** Parses "HH:MM" into minutes after midnight, or null when invalid. */
export function parseTimeMinutes(value: string): number | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Formats minutes after midnight as "HH:MM". */
export function formatTimeMinutes(minutes: number): string {
  const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const m = String(wrapped % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export function isLowConfidence(confidence: number | null | undefined): boolean {
  return typeof confidence === "number" && confidence >= 0 && confidence < LOW_CONFIDENCE_THRESHOLD;
}

function findTemplateByHours(
  start: number,
  end: number,
  templates: readonly ShiftTemplate[],
): ShiftTemplate | null {
  return (
    templates.find((t) => isWorkingKind(t.kind) && t.start === start && t.end === end) ??
    templates.find((t) => t.id === "custom") ??
    templates.find((t) => isWorkingKind(t.kind)) ??
    null
  );
}

/**
 * Turns one employee's extracted days into editable review rows mapped against the account's known
 * shift codes and the phone's saved shift templates.
 */
export function extractedDaysToReview(
  days: readonly ExtractedDay[],
  knownCodes: readonly KnownCode[],
  templates: readonly ShiftTemplate[],
): ReviewRow[] {
  const knownByCode = new Map<string, KnownCode>();
  for (const item of knownCodes) knownByCode.set(normalizeText(item.code), item);

  const offFallback = templates.find((t) => t.kind === "off")?.id ?? templates[0]?.id ?? "off";
  const workingFallback =
    templates.find((t) => t.id === "custom") ??
    templates.find((t) => isWorkingKind(t.kind)) ??
    templates[0];

  return days
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date))
    .map((day): ReviewRow => {
      const code = day.code.trim();
      const key = normalizeText(code);

      // 1. Account's saved shift-code mappings take priority for exact hours.
      const known = knownByCode.get(key);
      if (known) {
        const start = parseTimeMinutes(known.start);
        const end = parseTimeMinutes(known.end);
        if (start !== null && end !== null) {
          const tpl = findTemplateByHours(start, end, templates);
          const sameHours = tpl && tpl.start === start && tpl.end === end;
          return {
            date: day.date,
            code,
            confidence: day.confidence,
            off: false,
            templateId: tpl?.id ?? workingFallback?.id ?? "custom",
            ...(sameHours ? null : { start, end }),
            matchedKnown: true,
          };
        }
      }

      // 2. Match standard English/Arabic codes and spelled hours ("7-2", "22:00-07:00").
      const parsed = codeShift(code);
      if (parsed) {
        const tpl = templateFor(parsed, templates);
        const isOff = !isWorkingKind(parsed.kind);
        if (tpl) {
          return {
            date: day.date,
            code,
            confidence: day.confidence,
            off: isOff,
            templateId: tpl.id,
            ...(parsed.start !== undefined && parsed.end !== undefined
              ? { start: parsed.start, end: parsed.end }
              : null),
            matchedKnown: true,
          };
        }
        if (isOff) {
          return {
            date: day.date,
            code,
            confidence: day.confidence,
            off: true,
            templateId: offFallback,
            matchedKnown: true,
          };
        }
      }

      // 3. Match a custom template's user-given name.
      const byName = templates.find((t) => t.name && normalizeText(t.name) === key);
      if (byName) {
        return {
          date: day.date,
          code,
          confidence: day.confidence,
          off: !isWorkingKind(byName.kind),
          templateId: byName.id,
          matchedKnown: true,
        };
      }

      // 4. Unrecognized code: leave editable so the person confirms hours or template.
      return {
        date: day.date,
        code,
        confidence: day.confidence,
        off: false,
        templateId: workingFallback?.id ?? "custom",
        matchedKnown: false,
      };
    });
}

/** Converts reviewed rows into local phone planner entries. */
export function reviewRowsToPlans(
  rows: readonly ReviewRow[],
  templates: readonly ShiftTemplate[],
): { key: string; plan: DayPlan }[] {
  const offId = templates.find((t) => t.kind === "off")?.id ?? "off";
  return rows.map((row) => {
    const selected = templates.find((t) => t.id === row.templateId);
    if (row.off) {
      // Keep non-working markers like leave/sleeping when explicitly chosen; otherwise day off.
      const templateId = selected && !isWorkingKind(selected.kind) ? selected.id : offId;
      return { key: row.date, plan: { templateId } };
    }
    const plan: DayPlan = { templateId: row.templateId };
    if (row.start !== undefined && row.end !== undefined) {
      plan.start = row.start;
      plan.end = row.end;
    }
    return { key: row.date, plan };
  });
}

/** Builds the confirmSchedule request body for syncing reviewed shifts to the server account. */
export function buildConfirmPayload(
  imageId: string,
  employeeName: string,
  rows: readonly ReviewRow[],
  knownCodes: readonly KnownCode[],
  templates: readonly ShiftTemplate[],
): {
  id: string;
  employeeName: string;
  days: { date: string; code: string; confidence: number | null; off: boolean }[];
  codeTimes: KnownCode[];
} {
  const knownSet = new Set(knownCodes.map((k) => normalizeText(k.code)));
  const newTimes = new Map<string, KnownCode>();

  for (const row of rows) {
    if (row.off) continue;
    const code = row.code.trim() || "SHIFT";
    const key = normalizeText(code);
    if (knownSet.has(key) || newTimes.has(key)) continue;
    const tpl = templates.find((t) => t.id === row.templateId);
    const startMin = row.start ?? (tpl && isWorkingKind(tpl.kind) ? tpl.start : 8 * 60);
    const endMin = row.end ?? (tpl && isWorkingKind(tpl.kind) ? tpl.end : 16 * 60);
    newTimes.set(key, {
      code,
      start: formatTimeMinutes(startMin),
      end: formatTimeMinutes(endMin),
    });
  }

  return {
    id: imageId,
    employeeName: employeeName.trim() || "Me",
    days: rows.map((row) => ({
      date: row.date,
      code: row.code.trim() || (row.off ? "OFF" : "SHIFT"),
      confidence: row.confidence,
      off: row.off,
    })),
    codeTimes: Array.from(newTimes.values()),
  };
}

export type ScanErrorKind = "backend" | "auth" | "tooLarge" | "unreadable" | "generic";

/** Maps network/API errors from uploading or analyzing a schedule into a user-friendly category. */
export function scanErrorKind(error: unknown): ScanErrorKind {
  if (!error || typeof error !== "object") return "generic";
  const name = "name" in error ? String((error as { name?: unknown }).name) : "";
  if (name === "BackendUnavailableError") return "backend";
  const status = "status" in error ? Number((error as { status?: unknown }).status) : NaN;
  if (status === 401 || status === 403) return "auth";
  if (status === 413) return "tooLarge";
  if (status === 422) return "unreadable";
  return "generic";
}
