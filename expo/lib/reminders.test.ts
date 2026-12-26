import { describe, expect, test } from "bun:test";

import { DEFAULT_RULES, reminderTimes, shiftBounds, upcomingShifts, type Shift } from "./reminders";

const at = (h: number, m: number, day = 10) => new Date(2027, 0, day, h, m, 0, 0).getTime();
const morning: Shift = { id: "a", kind: "morning", start: at(8, 0), end: at(16, 0) };

describe("reminder times", () => {
  test("defaults: 30 min before, punch-in 5 min before, the middle, and the end", () => {
    expect(reminderTimes(morning, DEFAULT_RULES)).toEqual([
      { rule: "reminder", at: at(7, 30) },
      { rule: "punchIn", at: at(7, 55) },
      { rule: "middle", at: at(12, 0) },
      { rule: "punchOut", at: at(16, 0) },
    ]);
  });

  test("a rule that is switched off sends nothing", () => {
    const rules = { ...DEFAULT_RULES, middle: { enabled: false, offset: 0 } };
    expect(reminderTimes(morning, rules).map((r) => r.rule)).toEqual(["reminder", "punchIn", "punchOut"]);
  });

  test("changed minutes move the reminder and the punch-out", () => {
    const rules = { ...DEFAULT_RULES, reminder: { enabled: true, offset: 60 }, punchOut: { enabled: true, offset: 10 } };
    const times = reminderTimes(morning, rules);
    expect(times[0]).toEqual({ rule: "reminder", at: at(7, 0) });
    expect(times[3]).toEqual({ rule: "punchOut", at: at(15, 50) });
  });
});

describe("shifts", () => {
  test("a night shift ends the next day", () => {
    const { start, end } = shiftBounds(new Date(2027, 0, 10), [23, 0], [7, 0]);
    expect(start).toBe(at(23, 0));
    expect(end).toBe(at(7, 0, 11));
  });

  test("a shift still running counts as upcoming, a finished one does not", () => {
    const done: Shift = { id: "b", kind: "morning", start: at(8, 0, 9), end: at(16, 0, 9) };
    expect(upcomingShifts([morning, done], at(9, 0)).map((s) => s.id)).toEqual(["a"]);
  });
});
