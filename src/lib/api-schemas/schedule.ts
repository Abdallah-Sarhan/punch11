import { z } from "zod/v4";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif", "application/pdf"] as const;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const Shift = z.object({
  id: z.uuid(),
  start: z.iso.datetime({ offset: true }),
  end: z.iso.datetime({ offset: true }),
  /** The shift's name or code on the schedule, when it has one. */
  label: z.string().nullable(),
});

export const ScheduleDay = z.object({
  date: z.string().regex(DATE),
  code: z.string().trim().min(1).max(40),
  confidence: z.number().nullable(),
});

export const ScheduleEmployee = z.object({
  name: z.string(),
  identifier: z.string().nullable(),
  days: z.array(ScheduleDay),
});

export const CodeTimes = z.object({
  code: z.string().trim().min(1).max(40),
  start: z.string().regex(TIME),
  end: z.string().regex(TIME),
});

export const ScheduleAnalysis = z.object({
  employees: z.array(ScheduleEmployee),
  /** Codes the account already has hours for. */
  knownCodes: z.array(CodeTimes),
});

export const ConfirmScheduleInput = z.object({
  id: z.uuid(),
  employeeName: z.string().trim().min(1).max(200),
  days: z
    .array(ScheduleDay.extend({ off: z.boolean() }))
    .min(1)
    .max(120),
  /** Hours for the codes the account has none for yet. */
  codeTimes: z.array(CodeTimes).max(60),
});

/** What the analysis stored for an image; read loosely, since another service writes it. */
const RawAnalysis = z.object({
  employees: z
    .array(
      z.object({
        name: z.string().catch(""),
        identifier: z.union([z.string(), z.number()]).nullish().catch(null),
        schedule: z
          .array(z.object({ date: z.string(), shift_code: z.string(), confidence: z.number().nullish().catch(null) }))
          .catch([]),
      }),
    )
    .catch([]),
});

export function readAnalysis(raw: unknown): z.infer<typeof ScheduleEmployee>[] {
  const parsed = RawAnalysis.safeParse(raw);
  if (!parsed.success) return [];
  return parsed.data.employees
    .map((e) => ({
      name: e.name.trim(),
      identifier: e.identifier == null ? null : String(e.identifier),
      days: e.schedule
        .map((d) => ({ date: d.date, code: d.shift_code.trim().slice(0, 40), confidence: d.confidence ?? null }))
        .filter((d) => DATE.test(d.date) && d.code.length > 0),
    }))
    .filter((e) => e.name.length > 0 && e.days.length > 0);
}
