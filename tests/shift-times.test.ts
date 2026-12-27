import { expect, test } from "bun:test";

import { shiftWindow, zonedTimeToUtcISOString } from "../src/lib/shift-times";

test("a shift time is the wall-clock time in the person's time zone, not UTC", () => {
  expect(zonedTimeToUtcISOString("2026-10-25", "07:00", "Asia/Riyadh")).toBe("2026-10-25T04:00:00.000Z");
  expect(zonedTimeToUtcISOString("2026-10-25", "07:00", "UTC")).toBe("2026-10-25T07:00:00.000Z");
});

test("a shift that ends at or before its start ends the next day", () => {
  expect(shiftWindow("2026-10-25", "23:00", "07:00", "Asia/Riyadh")).toEqual({
    start: "2026-10-25T20:00:00.000Z",
    end: "2026-10-26T04:00:00.000Z",
  });
  expect(shiftWindow("2026-10-25", "07:00:00", "14:00:00", "Asia/Riyadh", false)).toEqual({
    start: "2026-10-25T04:00:00.000Z",
    end: "2026-10-25T11:00:00.000Z",
  });
});
