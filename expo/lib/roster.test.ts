import { describe, expect, test } from "bun:test";

import { builtinTemplates } from "./plan";
import { codeShift, parseRoster, rosterDates, suggestPlans } from "./roster";

const templates = builtinTemplates();

describe("parseRoster", () => {
  test("reads a tab separated roster with day headers", () => {
    const table = parseRoster(
      "Name\tMon\tTue\tWed\nSara\tM\tE\tOff\nOmar\tN\tN\tM\n",
    );
    expect(table?.names).toEqual(["Sara", "Omar"]);
    expect(table?.days).toEqual(["Mon", "Tue", "Wed"]);
    expect(table?.cells).toEqual([
      ["M", "E", "Off"],
      ["N", "N", "M"],
    ]);
  });

  test("reads a roster pasted without headers", () => {
    const table = parseRoster("Sara\tM\tE\nOmar\tN\tN");
    expect(table?.names).toEqual(["Sara", "Omar"]);
    expect(table?.days).toEqual(["", ""]);
    expect(table?.cells[0]).toEqual(["M", "E"]);
  });

  test("pads a short row so every day lines up", () => {
    const table = parseRoster("Name\tMon\tTue\tWed\nSara\tM\n");
    expect(table?.cells[0]).toEqual(["M", "", ""]);
  });

  test("ignores blank lines and repeated names", () => {
    const table = parseRoster("Name\tMon\tTue\n\nSara\tM\tE\n\nSara\tM\tE\n");
    expect(table?.names).toEqual(["Sara"]);
  });

  test("returns null when there is nothing to read", () => {
    expect(parseRoster("")).toBeNull();
    expect(parseRoster("Sara")).toBeNull();
  });
});

describe("rosterDates", () => {
  test("turns day-first dates into the right year", () => {
    const table = parseRoster("Name\t01/12\t03/12\nSara\tM\tE\n");
    expect(table).not.toBeNull();
    const dates = rosterDates(table!, new Date(2026, 11, 28));
    expect(dates.slice(0, 2)).toEqual(["2026-12-01", "2026-12-03"]);
    expect(dates).toHaveLength(7);
  });

  test("lands weekday headers on the coming week", () => {
    const table = parseRoster("Name\tMon\tWed\nSara\tM\tE\n");
    // 28 December 2026 is a Monday.
    const dates = rosterDates(table!, new Date(2026, 11, 28));
    expect(dates.slice(0, 2)).toEqual(["2026-12-28", "2026-12-30"]);
    expect(dates[2]).toBe("2026-12-31");
  });

  test("falls back to seven days from today", () => {
    const table = parseRoster("Name\t\t\nSara\tM\tE\n");
    const dates = rosterDates(table!, new Date(2026, 11, 28));
    expect(dates[0]).toBe("2026-12-28");
    expect(dates).toHaveLength(7);
  });
});

describe("codeShift", () => {
  test("reads the usual letters", () => {
    expect(codeShift("M")?.kind).toBe("morning");
    expect(codeShift("e")?.kind).toBe("evening");
    expect(codeShift("N")?.kind).toBe("night");
    expect(codeShift("OFF")?.kind).toBe("off");
    expect(codeShift("ONCALL")?.kind).toBe("onCall");
  });

  test("reads Arabic codes", () => {
    expect(codeShift("راحة")?.kind).toBe("off");
    expect(codeShift("صباحي")?.kind).toBe("morning");
    expect(codeShift("إجازة")?.kind).toBe("leave");
  });

  test("reads spelled hours as an afternoon shift", () => {
    expect(codeShift("7-2")).toEqual({ kind: "custom", start: 7 * 60, end: 14 * 60 });
    expect(codeShift("2-10")).toEqual({ kind: "custom", start: 14 * 60, end: 22 * 60 });
    expect(codeShift("22:00-07:00")).toEqual({ kind: "custom", start: 22 * 60, end: 7 * 60 });
  });

  test("reads an empty cell as nothing", () => {
    expect(codeShift("")).toBeNull();
    expect(codeShift("?")).toBeNull();
  });
});

describe("suggestPlans", () => {
  test("puts the row's shifts on the right days", () => {
    const table = parseRoster("Name\tMon\tTue\tWed\nSara\tM\tOFF\t2-10\n");
    const plans = suggestPlans(table!, 0, templates, new Date(2026, 11, 28));
    expect(plans.map((p) => p.key)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30"]);
    expect(plans[0].plan).toEqual({ templateId: "morning" });
    expect(plans[1].plan).toEqual({ templateId: "off" });
    expect(plans[2].plan).toEqual({ templateId: "custom", start: 14 * 60, end: 22 * 60 });
  });

  test("skips days it cannot read", () => {
    const table = parseRoster("Name\tMon\tTue\nSara\tM\t?\n");
    const plans = suggestPlans(table!, 0, templates, new Date(2026, 11, 28));
    expect(plans).toHaveLength(1);
  });
});
