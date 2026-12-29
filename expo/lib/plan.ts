// The shift planner: saved shift times, the week's roster, punch rules, wake-up
// alarms, everyday reminders and leave. Pure functions, no react-native imports,
// so `bun test` can run them.

export type ShiftKind =
  | "morning"
  | "evening"
  | "night"
  | "onCall"
  | "custom"
  | "off"
  | "sleeping"
  | "leave";

/** Every kind the planner offers, in the order it lists them. */
export const SHIFT_KINDS: ShiftKind[] = [
  "morning",
  "evening",
  "night",
  "onCall",
  "custom",
  "off",
  "sleeping",
  "leave",
];

/** Kinds that have hours and punches. The rest are day markers. */
export function isWorkingKind(kind: ShiftKind): boolean {
  return kind !== "off" && kind !== "sleeping" && kind !== "leave";
}

export type PunchId = "punchIn" | "middle" | "punchOut" | "overDuty";

export const PUNCH_ORDER: PunchId[] = ["punchIn", "middle", "punchOut", "overDuty"];

/** How a punch announces itself: a ring, a quiet notification, or nothing. */
export type PunchAlert = "alarm" | "notification" | "none";

export interface Punch {
  enabled: boolean;
  alert: PunchAlert;
}

export type Punches = Record<PunchId, Punch>;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export function noPunches(): Punches {
  return {
    punchIn: { enabled: false, alert: "none" },
    middle: { enabled: false, alert: "none" },
    punchOut: { enabled: false, alert: "none" },
    overDuty: { enabled: false, alert: "none" },
  };
}

/** Every working shift starts with a ringing punch-in, a quiet middle punch and a ringing punch-out. */
export function defaultPunches(): Punches {
  return {
    punchIn: { enabled: true, alert: "alarm" },
    middle: { enabled: true, alert: "notification" },
    punchOut: { enabled: true, alert: "alarm" },
    overDuty: { enabled: false, alert: "notification" },
  };
}

export function punchesFor(kind: ShiftKind): Punches {
  return isWorkingKind(kind) ? defaultPunches() : noPunches();
}

export interface ShiftTemplate {
  id: string;
  /** Null for the built-in shifts, which take their label from the language pack. */
  name: string | null;
  kind: ShiftKind;
  /** Minutes after midnight. An end at or before the start runs into the next day. */
  start: number;
  end: number;
  punches: Punches;
  /** Built-in shifts keep their id, so a reset can always bring them back. */
  builtin: boolean;
}

const at = (hour: number, minute = 0) => hour * 60 + minute;

/** The saved shift times: the four duty shifts the planner starts with, plus the day markers. */
export function builtinTemplates(): ShiftTemplate[] {
  return [
    { id: "morning", name: null, kind: "morning", start: at(7), end: at(14), punches: defaultPunches(), builtin: true },
    { id: "evening", name: null, kind: "evening", start: at(14), end: at(22), punches: defaultPunches(), builtin: true },
    { id: "night", name: null, kind: "night", start: at(22), end: at(7), punches: defaultPunches(), builtin: true },
    { id: "onCall", name: null, kind: "onCall", start: at(7), end: at(19), punches: defaultPunches(), builtin: true },
    { id: "custom", name: null, kind: "custom", start: at(8), end: at(16), punches: defaultPunches(), builtin: false },
    { id: "off", name: null, kind: "off", start: 0, end: 0, punches: noPunches(), builtin: true },
    { id: "sleeping", name: null, kind: "sleeping", start: 0, end: 0, punches: noPunches(), builtin: true },
    { id: "leave", name: null, kind: "leave", start: 0, end: 0, punches: noPunches(), builtin: true },
  ];
}

/** The built-in hours, for a template that was edited back to its defaults. */
export const BUILTIN_DEFAULTS = builtinTemplates();

export function resetTemplate(template: ShiftTemplate): ShiftTemplate {
  const original = BUILTIN_DEFAULTS.find((t) => t.id === template.id);
  return original ?? template;
}

// ---- The roster ---------------------------------------------------------

export interface DayPlan {
  templateId: string;
  /** Minutes after midnight, when this day alone has other hours than the saved shift. */
  start?: number;
  end?: number;
}

/** One entry per planned day, keyed by `dateKey`. */
export type DayPlans = Record<string, DayPlan>;

export function dateKey(d: Date | number): string {
  const x = new Date(d);
  const month = `${x.getMonth() + 1}`.padStart(2, "0");
  const day = `${x.getDate()}`.padStart(2, "0");
  return `${x.getFullYear()}-${month}-${day}`;
}

export function dayFromKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export interface PlannedShift {
  templateId: string;
  kind: ShiftKind;
  /** Epoch ms, in the phone's own time. */
  start: number;
  end: number;
  punches: Punches;
  /** True when this is a second (extra/over) shift added on the same day. */
  extra?: boolean;
}

/** The shift a plan puts on `day`, or null when the day has no plan or marks a day off. */
export function plannedShift(
  plan: DayPlan | undefined,
  templates: readonly ShiftTemplate[],
  day: Date,
  extra = false,
): PlannedShift | null {
  if (!plan) return null;
  const template = templates.find((t) => t.id === plan.templateId);
  if (!template || !isWorkingKind(template.kind)) return null;
  const start = plan.start ?? template.start;
  const end = plan.end ?? template.end;
  const s = new Date(day);
  s.setHours(Math.floor(start / 60), start % 60, 0, 0);
  const e = new Date(day);
  e.setHours(Math.floor(end / 60), end % 60, 0, 0);
  if (e.getTime() <= s.getTime()) e.setDate(e.getDate() + 1);
  return {
    templateId: template.id,
    kind: template.kind,
    start: s.getTime(),
    end: e.getTime(),
    punches: template.punches,
    ...(extra ? { extra: true } : null),
  };
}

/** Every planned shift in the `days` days from `from`, soonest first. */
export function shiftsInRange(
  plans: DayPlans,
  templates: readonly ShiftTemplate[],
  from: Date,
  days: number,
): PlannedShift[] {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const out: PlannedShift[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(start);
    day.setDate(day.getDate() + i);
    const shift = plannedShift(plans[dateKey(day)], templates, day);
    if (shift) out.push(shift);
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Primary and optional second (extra) shifts in the `days` days from `from`, soonest first. */
export function allShiftsInRange(
  plans: DayPlans,
  extraPlans: DayPlans,
  templates: readonly ShiftTemplate[],
  from: Date,
  days: number,
): PlannedShift[] {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const out: PlannedShift[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(start);
    day.setDate(day.getDate() + i);
    const key = dateKey(day);
    const first = plannedShift(plans[key], templates, day, false);
    if (first) out.push(first);
    const second = plannedShift(extraPlans[key], templates, day, true);
    if (second) out.push(second);
  }
  return out.sort((a, b) => a.start - b.start);
}

/** A shift that has started and not ended, for the "your shift now" line. */
export function runningShift(shifts: readonly PlannedShift[], now: number): PlannedShift | null {
  return shifts.find((s) => s.start <= now && s.end > now) ?? null;
}

export interface PlannedPunch {
  id: PunchId;
  at: number;
  alert: Exclude<PunchAlert, "none">;
}

/** When each switched-on punch of a shift fires: on time, mid-shift, at the end, and an hour of overtime. */
export function punchTimes(shift: Pick<PlannedShift, "start" | "end" | "punches">): PlannedPunch[] {
  const span = shift.end - shift.start;
  const nominal: Record<PunchId, number> = {
    punchIn: shift.start,
    middle: shift.start + Math.round(span / 2),
    punchOut: shift.end,
    overDuty: shift.end + 30 * MINUTE,
  };
  return PUNCH_ORDER.flatMap((id) => {
    const punch = shift.punches[id];
    if (!punch.enabled || punch.alert === "none") return [];
    return [{ id, at: nominal[id], alert: punch.alert }];
  }).sort((a, b) => a.at - b.at);
}

/** The next punch still ahead today, and one just behind, for the countdown card. */
export function nextPunch(
  shifts: readonly PlannedShift[],
  now: number,
): { punch: PlannedPunch; shift: PlannedShift } | null {
  const all = shifts
    .flatMap((shift) => punchTimes(shift).map((punch) => ({ punch, shift })))
    .sort((a, b) => a.punch.at - b.punch.at);
  return all.find((p) => p.punch.at > now) ?? null;
}

/** How many minutes before a punch its countdown opens. */
export const COUNTDOWN_MINUTES = 2;

export type CountdownState = {
  punch: PlannedPunch;
  shift: PlannedShift;
  /** Minutes left, negative once the punch is overdue. */
  minutes: number;
  phase: "ahead" | "due" | "overdue";
};

/** The countdown to show now: within the two minutes before a punch, and for five minutes after. */
export function countdownNow(shifts: readonly PlannedShift[], now: number): CountdownState | null {
  const punches = shifts
    .flatMap((shift) => punchTimes(shift).map((punch) => ({ punch, shift })))
    .sort((a, b) => a.punch.at - b.punch.at);
  for (const item of punches) {
    const minutes = Math.round((item.punch.at - now) / MINUTE);
    if (minutes <= COUNTDOWN_MINUTES && minutes >= -5) {
      return {
        ...item,
        minutes,
        phase: minutes > 0 ? "ahead" : minutes === 0 ? "due" : "overdue",
      };
    }
  }
  return null;
}

// ---- Wake-up alarms -----------------------------------------------------

export interface CustomAlarm {
  id: string;
  hour: number;
  minute: number;
  /** Weekdays it rings on, 0 = Sunday. Empty rings every day. */
  days: number[];
}

export interface WakeSettings {
  /** Ring on the day a shift starts, before its first punch. */
  followShifts: boolean;
  /** Minutes before the shift start. */
  leadMinutes: number;
  customs: CustomAlarm[];
}

export const DEFAULT_WAKE: WakeSettings = { followShifts: true, leadMinutes: 90, customs: [] };

/** The wake-up for `day`: the shift-following one, or an earlier custom alarm. */
export function wakeUpFor(
  day: Date,
  plans: DayPlans,
  templates: readonly ShiftTemplate[],
  wake: WakeSettings,
): number | null {
  const times: number[] = [];
  const shift = plannedShift(plans[dateKey(day)], templates, day);
  if (wake.followShifts && shift) times.push(shift.start - wake.leadMinutes * MINUTE);
  const weekday = new Date(day).getDay();
  for (const alarm of wake.customs) {
    if (alarm.days.length && !alarm.days.includes(weekday)) continue;
    const d = new Date(day);
    d.setHours(alarm.hour, alarm.minute, 0, 0);
    times.push(d.getTime());
  }
  return times.length ? Math.min(...times) : null;
}

/** The next wake-up in the week ahead, for the "next wake-up" line. */
export function nextWakeUp(
  from: number,
  plans: DayPlans,
  templates: readonly ShiftTemplate[],
  wake: WakeSettings,
): number | null {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const day = new Date(start);
    day.setDate(day.getDate() + i);
    const alarm = wakeUpFor(day, plans, templates, wake);
    if (alarm !== null && alarm > from) return alarm;
  }
  return null;
}

// ---- Everyday reminders -------------------------------------------------

export type ReminderFrequency = "once" | "daily" | "every2" | "weekly" | "monthly";
export type ReminderPriority = "important" | "normal" | "low";

export interface Reminder {
  id: string;
  title: string;
  note: string;
  hour: number;
  minute: number;
  frequency: ReminderFrequency;
  /** The first day it applies, as `dateKey`; unused for a once-only reminder that has none. */
  date: string;
  priority: ReminderPriority;
  /** Rings like an alarm instead of arriving quietly. */
  alarm: boolean;
  enabled: boolean;
}

const startOfDay = (t: number): number => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** When the reminder next rings after `now`, or null when it will not. */
export function reminderNext(reminder: Reminder, now: number): number | null {
  if (!reminder.enabled) return null;
  const first = reminder.date ? dayFromKey(reminder.date) : new Date(now);
  const firstDay = startOfDay(first.getTime());
  const on = (dayStart: number): number => {
    const d = new Date(dayStart);
    d.setHours(reminder.hour, reminder.minute, 0, 0);
    return d.getTime();
  };
  const daysBetween = Math.round((startOfDay(now) - firstDay) / DAY);

  switch (reminder.frequency) {
    case "once": {
      const at = on(firstDay);
      return at > now ? at : null;
    }
    case "daily": {
      const today = on(startOfDay(now));
      if (today > now && today >= on(firstDay)) return today;
      return on(startOfDay(now) + DAY);
    }
    case "every2": {
      for (let i = Math.max(0, daysBetween); i < daysBetween + 4; i++) {
        if (i % 2 !== 0) continue;
        const at = on(firstDay + i * DAY);
        if (at > now) return at;
      }
      return null;
    }
    case "weekly": {
      for (let i = Math.max(0, daysBetween); i < daysBetween + 15; i++) {
        if (i % 7 !== 0) continue;
        const at = on(firstDay + i * DAY);
        if (at > now) return at;
      }
      return null;
    }
    case "monthly": {
      const base = new Date(firstDay);
      for (let i = 0; i < 14; i++) {
        const d = new Date(base);
        d.setMonth(base.getMonth() + i);
        const at = on(startOfDay(d.getTime()));
        if (at > now) return at;
      }
      return null;
    }
  }
}

/** The reminders due today, soonest first. */
export function remindersToday(reminders: readonly Reminder[], now: number): { reminder: Reminder; at: number }[] {
  const end = startOfDay(now) + DAY;
  return reminders
    .flatMap((reminder) => {
      const at = reminderNext(reminder, startOfDay(now) - 1);
      return at !== null && at < end ? [{ reminder, at }] : [];
    })
    .sort((a, b) => a.at - b.at);
}

// ---- Leave --------------------------------------------------------------

export type LeaveType = "annual" | "sick" | "emergency" | "other";
export type LeaveStatus = "planned" | "approved";

export interface Leave {
  id: string;
  type: LeaveType;
  days: number;
  /** First and last day, as `dateKey`. */
  start: string;
  end: string;
  status: LeaveStatus;
  /** A reminder the day before it starts, and on the day back at work. */
  beforeReminder: boolean;
  returnReminder: boolean;
}

/** Days from the first to the last date, both counted. */
export function leaveDays(start: string, end: string): number {
  const from = dayFromKey(start).getTime();
  const to = dayFromKey(end).getTime();
  if (to < from) return 0;
  return Math.round((to - from) / DAY) + 1;
}

/** Whether `day` falls inside any leave period. */
export function onLeave(leaves: readonly Leave[], day: Date | number): boolean {
  const key = dateKey(day);
  return leaves.some((leave) => key >= leave.start && key <= leave.end);
}

/** Remaining annual leave in days, given an allowance and the periods taken. */
export function leaveBalance(leaves: readonly Leave[], allowance: number): number {
  const taken = leaves
    .filter((leave) => leave.type === "annual" && leave.status !== "planned")
    .reduce((sum, leave) => sum + leave.days, 0);
  return Math.max(0, allowance - taken);
}

// ---- Punch history ------------------------------------------------------

export type PunchStatus = "confirmed" | "missed";

export interface PunchEvent {
  id: string;
  punch: PunchId;
  /** Epoch ms when the punch was due. */
  at: number;
  templateId: string;
  status: PunchStatus;
}

export function punchHistory(
  events: readonly PunchEvent[],
  filter: "all" | PunchStatus,
  now: number,
  days = 30,
): PunchEvent[] {
  const since = startOfDay(now) - days * DAY;
  return events
    .filter((e) => e.at >= since && (filter === "all" || e.status === filter))
    .sort((a, b) => b.at - a.at);
}

// ---- Rest-day & leave checks --------------------------------------------

export interface RestGapWarning {
  /** End time of the earlier shift and start time of the next shift (epoch ms). */
  previousEnd: number;
  nextStart: number;
  /** Whole hours of rest between shifts (rounded down). Negative when shifts overlap. */
  hours: number;
  dateKey: string;
}

/** Checks consecutive working shifts for short rest (< minRestHours, default 11h) or overlap. */
export function restGapWarnings(
  shifts: readonly PlannedShift[],
  minRestHours = 11,
): RestGapWarning[] {
  const sorted = [...shifts].sort((a, b) => a.start - b.start);
  const warnings: RestGapWarning[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const next = sorted[i];
    const gapHours = (next.start - prev.end) / (60 * MINUTE);
    if (gapHours < minRestHours) {
      warnings.push({
        previousEnd: prev.end,
        nextStart: next.start,
        hours: Math.floor(gapHours),
        dateKey: dateKey(next.start),
      });
    }
  }
  return warnings;
}

/** Working shifts that fall on a recorded leave day. */
export function leaveConflicts(
  shifts: readonly PlannedShift[],
  leaves: readonly Leave[],
): PlannedShift[] {
  return shifts.filter((shift) => onLeave(leaves, shift.start));
}

export { DAY, MINUTE };
