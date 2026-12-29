import { describe, expect, test } from "bun:test";

import {
  COUNTDOWN_MINUTES,
  DEFAULT_WAKE,
  allShiftsInRange,
  builtinTemplates,
  countdownNow,
  dateKey,
  defaultPunches,
  leaveBalance,
  leaveConflicts,
  leaveDays,
  noPunches,
  onLeave,
  plannedShift,
  punchTimes,
  reminderNext,
  restGapWarnings,
  shiftsInRange,
  wakeUpFor,
  type DayPlans,
  type Leave,
  type Reminder,
  type ShiftTemplate,
} from "./plan";

const day = (d = 10) => new Date(2027, 0, d, 0, 0, 0, 0);
const at = (h: number, m = 0, d = 10) => new Date(2027, 0, d, h, m, 0, 0).getTime();
const templates = builtinTemplates();

const morning = (overrides: Partial<ShiftTemplate> = {}): ShiftTemplate => ({
  ...templates.find((t) => t.id === "morning")!,
  ...overrides,
});

describe("the roster", () => {
  test("a day's shift takes the saved hours", () => {
    const shift = plannedShift({ templateId: "morning" }, templates, day());
    expect(shift?.start).toBe(at(7));
    expect(shift?.end).toBe(at(14));
    expect(shift?.kind).toBe("morning");
  });

  test("one day can run other hours than the saved shift", () => {
    const shift = plannedShift({ templateId: "morning", start: 8 * 60, end: 14 * 60 }, templates, day());
    expect(shift?.start).toBe(at(8));
    expect(shift?.end).toBe(at(14));
  });

  test("a night shift ends the following morning", () => {
    const shift = plannedShift({ templateId: "night" }, templates, day());
    expect(shift?.start).toBe(at(22));
    expect(shift?.end).toBe(at(7, 0, 11));
  });

  test("day markers are not shifts", () => {
    expect(plannedShift({ templateId: "off" }, templates, day())).toBeNull();
    expect(plannedShift({ templateId: "leave" }, templates, day())).toBeNull();
  });

  test("the range lists only planned shifts, soonest first", () => {
    const plans: DayPlans = {
      [dateKey(day(10))]: { templateId: "morning" },
      [dateKey(day(12))]: { templateId: "night" },
      [dateKey(day(11))]: { templateId: "off" },
    };
    expect(shiftsInRange(plans, templates, day(), 7).map((s) => s.kind)).toEqual(["morning", "night"]);
  });
});

describe("punches", () => {
  test("defaults ring on time in, quietly mid-shift, and ring at the end", () => {
    const shift = plannedShift({ templateId: "morning" }, templates, day())!;
    expect(punchTimes(shift)).toEqual([
      { id: "punchIn", at: at(7), alert: "alarm" },
      { id: "middle", at: at(10, 30), alert: "notification" },
      { id: "punchOut", at: at(14), alert: "alarm" },
    ]);
  });

  test("a switched-off punch sends nothing, and a silent one sends no alert", () => {
    const punches = defaultPunches();
    punches.middle = { enabled: false, alert: "notification" };
    punches.overDuty = { enabled: true, alert: "none" };
    const shift = plannedShift({ templateId: "morning" }, templates, day())!;
    expect(punchTimes({ ...shift, punches }).map((p) => p.id)).toEqual(["punchIn", "punchOut"]);
  });

  test("the overtime punch comes half an hour after the shift ends", () => {
    const punches = noPunches();
    punches.overDuty = { enabled: true, alert: "alarm" };
    const shift = plannedShift({ templateId: "morning" }, templates, day())!;
    expect(punchTimes({ ...shift, punches })).toEqual([{ id: "overDuty", at: at(14, 30), alert: "alarm" }]);
  });

  test("the countdown opens two minutes before a punch and closes five minutes after", () => {
    const shift = { ...plannedShift({ templateId: "morning" }, templates, day())! };
    const justBefore = at(7) - COUNTDOWN_MINUTES * 60_000 + 30_000;
    expect(countdownNow([shift], justBefore)?.phase).toBe("ahead");
    expect(countdownNow([shift], at(7))?.phase).toBe("due");
    expect(countdownNow([shift], at(7) + 5 * 60_000)?.phase).toBe("overdue");
    expect(countdownNow([shift], at(7) + 6 * 60_000)).toBeNull();
    expect(countdownNow([shift], at(6))).toBeNull();
  });
});

describe("wake-up alarms", () => {
  test("it rings before the first shift of a working day", () => {
    const plans: DayPlans = { [dateKey(day())]: { templateId: "morning" } };
    expect(wakeUpFor(day(), plans, templates, DEFAULT_WAKE)).toBe(at(5, 30));
  });

  test("it skips days without a shift", () => {
    const plans: DayPlans = { [dateKey(day())]: { templateId: "off" } };
    expect(wakeUpFor(day(), plans, templates, DEFAULT_WAKE)).toBeNull();
  });

  test("a custom alarm rings even on a day off", () => {
    const wake = { ...DEFAULT_WAKE, customs: [{ id: "a", hour: 9, minute: 15, days: [] }] };
    expect(wakeUpFor(day(), {}, templates, wake)).toBe(at(9, 15));
  });
});

describe("everyday reminders", () => {
  const base: Reminder = {
    id: "r",
    title: "Check supplies",
    note: "",
    hour: 11,
    minute: 0,
    frequency: "daily",
    date: dateKey(day()),
    priority: "normal",
    alarm: false,
    enabled: true,
  };

  test("a daily reminder rings today when its time is still ahead", () => {
    expect(reminderNext(base, at(9))).toBe(at(11));
  });

  test("a daily reminder already past rings tomorrow", () => {
    expect(reminderNext(base, at(12))).toBe(at(11, 0, 11));
  });

  test("a reminder switched off never rings", () => {
    expect(reminderNext({ ...base, enabled: false }, at(9))).toBeNull();
  });

  test("a once reminder in the past does not ring again", () => {
    expect(reminderNext({ ...base, frequency: "once" }, at(12))).toBeNull();
  });

  test("every other day skips a day", () => {
    expect(reminderNext({ ...base, frequency: "every2" }, at(12))).toBe(at(11, 0, 12));
    expect(reminderNext({ ...base, frequency: "every2" }, at(11, 0, 11))).toBe(at(11, 0, 12));
  });

  test("weekly waits for the same weekday", () => {
    expect(reminderNext({ ...base, frequency: "weekly" }, at(12))).toBe(at(11, 0, 17));
  });
});

describe("leave", () => {
  test("days count both the first and the last date", () => {
    expect(leaveDays("2027-01-10", "2027-01-12")).toBe(3);
    expect(leaveDays("2027-01-10", "2027-01-09")).toBe(0);
  });

  test("a day inside a period is on leave", () => {
    const leaves: Leave[] = [
      {
        id: "l",
        type: "annual",
        days: 3,
        start: "2027-01-10",
        end: "2027-01-12",
        status: "approved",
        beforeReminder: true,
        returnReminder: true,
      },
    ];
    expect(onLeave(leaves, day(11))).toBe(true);
    expect(onLeave(leaves, day(13))).toBe(false);
  });

  test("the balance counts approved annual leave only", () => {
    const leave = (status: "planned" | "approved", days: number): Leave => ({
      id: status,
      type: "annual",
      days,
      start: "2027-01-10",
      end: "2027-01-12",
      status,
      beforeReminder: false,
      returnReminder: false,
    });
    expect(leaveBalance([leave("approved", 3), leave("planned", 5)], 30)).toBe(27);
  });
});

describe("second shifts, rest checks and leave conflicts", () => {
  test("includes second shift on the same day sorted by start time", () => {
    const plans: DayPlans = { [dateKey(day(10))]: { templateId: "morning" } };
    const extras: DayPlans = { [dateKey(day(10))]: { templateId: "evening" } };
    const shifts = allShiftsInRange(plans, extras, templates, day(10), 1);
    expect(shifts).toHaveLength(2);
    expect(shifts[0].extra).toBeUndefined();
    expect(shifts[1].extra).toBe(true);
    expect(shifts[1].start).toBeGreaterThan(shifts[0].start);
  });

  test("warns when rest between shifts is under 11 hours or overlapping", () => {
    const night = plannedShift({ templateId: "night" }, templates, day(10))!;
    const nextMorning = plannedShift({ templateId: "morning" }, templates, day(11))!;
    const warnings = restGapWarnings([night, nextMorning]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].hours).toBe(0);

    const sameDayMorning = plannedShift({ templateId: "morning" }, templates, day(10))!;
    const overlap = plannedShift({ templateId: "custom", start: 12 * 60, end: 18 * 60 }, templates, day(10), true)!;
    expect(restGapWarnings([sameDayMorning, overlap])[0].hours).toBeLessThan(0);
  });

  test("flags working shifts that overlap recorded leave", () => {
    const shift = plannedShift({ templateId: "morning" }, templates, day(11))!;
    const leaves: Leave[] = [
      {
        id: "l1",
        type: "annual",
        days: 2,
        start: dateKey(day(10)),
        end: dateKey(day(11)),
        status: "approved",
        beforeReminder: false,
        returnReminder: false,
      },
    ];
    expect(leaveConflicts([shift], leaves)).toHaveLength(1);
  });
});
