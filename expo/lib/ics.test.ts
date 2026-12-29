import { describe, expect, test } from "bun:test";

import { buildScheduleIcs, escapeIcsText, formatIcsUtc } from "./ics";
import { builtinTemplates, plannedShift } from "./plan";

const templates = builtinTemplates();

describe("ics helpers", () => {
  test("formats UTC timestamp per RFC 5545", () => {
    expect(formatIcsUtc(Date.UTC(2026, 11, 28, 7, 30, 0))).toBe("20261228T073000Z");
  });

  test("escapes commas, semicolons, backslashes, and newlines", () => {
    expect(escapeIcsText("Ward A, B; C\\D\nLine 2")).toBe("Ward A\\, B\\; C\\\\D\\nLine 2");
  });

  test("builds a valid VCALENDAR with VEVENT and VALARM entries", () => {
    const day = new Date(2026, 11, 28);
    const shift = plannedShift({ templateId: "morning" }, templates, day)!;
    const second = plannedShift({ templateId: "evening" }, templates, day, true)!;
    const ics = buildScheduleIcs([shift, second], templates, {
      calendarName: "Shiftly",
      kinds: { morning: "Morning", evening: "Evening" },
      punchLabels: { punchIn: "In", middle: "Mid", punchOut: "Out", overDuty: "Extra" },
      extraLabel: "Extra shift",
      location: "ER, Unit 2",
      now: Date.UTC(2026, 11, 27, 12, 0, 0),
    });

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("VERSION:2.0\r\n");
    expect(ics).toContain("SUMMARY:Morning\r\n");
    expect(ics).toContain("SUMMARY:Evening (Extra shift)\r\n");
    expect(ics).toContain("LOCATION:ER\\, Unit 2\r\n");
    expect(ics).toContain("BEGIN:VALARM\r\n");
    expect(ics).toContain("TRIGGER;RELATED=START:PT0M\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });
});
