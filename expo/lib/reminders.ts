// Pure shift and reminder rules: no react-native imports, so `bun test` can run them.

export type ShiftKind = "morning" | "evening" | "night";

export interface Shift {
  id: string;
  kind: ShiftKind;
  /** Epoch ms, in the phone's own time. */
  start: number;
  end: number;
  /** A seeded example: shown, never alerted about. */
  sample?: boolean;
}

export type RuleId = "reminder" | "punchIn" | "middle" | "punchOut";

export interface Rule {
  enabled: boolean;
  /** Minutes before the shift start (reminder, punchIn) or before its end (punchOut). Unused for middle. */
  offset: number;
}

export type Rules = Record<RuleId, Rule>;

export const RULE_ORDER: RuleId[] = ["reminder", "punchIn", "middle", "punchOut"];

export const DEFAULT_RULES: Rules = {
  reminder: { enabled: true, offset: 30 },
  punchIn: { enabled: true, offset: 5 },
  middle: { enabled: true, offset: 0 },
  punchOut: { enabled: true, offset: 0 },
};

export const PRESETS: Record<ShiftKind, { start: [number, number]; end: [number, number] }> = {
  morning: { start: [7, 0], end: [15, 0] },
  evening: { start: [15, 0], end: [23, 0] },
  night: { start: [23, 0], end: [7, 0] },
};

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** When each enabled rule fires for a shift, soonest first. */
export function reminderTimes(shift: Shift, rules: Rules): { rule: RuleId; at: number }[] {
  const at: Record<RuleId, number> = {
    reminder: shift.start - rules.reminder.offset * MINUTE,
    punchIn: shift.start - rules.punchIn.offset * MINUTE,
    middle: Math.round((shift.start + shift.end) / 2),
    punchOut: shift.end - rules.punchOut.offset * MINUTE,
  };
  return RULE_ORDER.filter((rule) => rules[rule].enabled)
    .map((rule) => ({ rule, at: at[rule] }))
    .sort((a, b) => a.at - b.at);
}

/** Start and end on `day` for wall-clock times; an end at or before the start is the next day. */
export function shiftBounds(day: Date, start: [number, number], end: [number, number]): { start: number; end: number } {
  const s = new Date(day);
  s.setHours(start[0], start[1], 0, 0);
  const e = new Date(day);
  e.setHours(end[0], end[1], 0, 0);
  if (e.getTime() <= s.getTime()) e.setDate(e.getDate() + 1);
  return { start: s.getTime(), end: e.getTime() };
}

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function sameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}

export function addDays(t: number, days: number): number {
  const d = new Date(t);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Shifts that have not ended yet, soonest first. */
export function upcomingShifts(shifts: readonly Shift[], now: number): Shift[] {
  return shifts.filter((s) => s.end > now).sort((a, b) => a.start - b.start);
}

const SAMPLE_PATTERN: (ShiftKind | null)[] = ["morning", "morning", "evening", "evening", null, "night", "night", null];

/** Two weeks of example shifts around `now`, with days off, so the first launch is not empty. */
export function sampleShifts(now: number): Shift[] {
  const today = startOfDay(now);
  const out: Shift[] = [];
  for (let i = -7; i <= 7; i++) {
    const kind = SAMPLE_PATTERN[(i + 7) % SAMPLE_PATTERN.length];
    if (!kind) continue;
    const preset = PRESETS[kind];
    out.push({ id: `sample-${i}`, kind, sample: true, ...shiftBounds(new Date(addDays(today, i)), preset.start, preset.end) });
  }
  return out;
}

export { DAY, MINUTE };
