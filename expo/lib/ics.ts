// RFC 5545 (.ics) calendar export for planned shifts, including punch reminders
// as VALARM entries. Pure functions, no react-native imports, so `bun test` can
// run them.

import { shiftLabel } from "./labels";
import { punchTimes, type PlannedShift, type PunchId, type ShiftTemplate } from "./plan";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Formats an epoch timestamp as RFC 5545 UTC datetime ("YYYYMMDDTHHMMSSZ"). */
export function formatIcsUtc(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}

/** Escapes text values per RFC 5545 §3.3.11. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export interface BuildIcsOptions {
  /** Calendar display name. */
  calendarName?: string;
  /** Localized shift kind labels. */
  kinds: Record<string, string>;
  /** Localized punch labels (for VALARM descriptions). */
  punchLabels: Record<PunchId, string>;
  /** Optional suffix/tag for second shifts on the same day. */
  extraLabel?: string;
  /** Optional workplace/unit placed in LOCATION. */
  location?: string;
  /** Timestamp for DTSTAMP (defaults to Date.now()). */
  now?: number;
}

/** Builds a valid RFC 5545 .ics calendar file containing all provided shifts and punch alarms. */
export function buildScheduleIcs(
  shifts: readonly PlannedShift[],
  templates: readonly ShiftTemplate[],
  options: BuildIcsOptions,
): string {
  const stamp = formatIcsUtc(options.now ?? Date.now());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Shiftly//Duty Schedule//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(options.calendarName ?? "Shiftly")}`,
  ];

  const sorted = [...shifts].sort((a, b) => a.start - b.start);
  for (const shift of sorted) {
    const baseName = shiftLabel(shift, templates, options.kinds);
    const summary = shift.extra && options.extraLabel ? `${baseName} (${options.extraLabel})` : baseName;
    const punches = punchTimes(shift);
    const descLines = punches.map((p) => {
      const d = new Date(p.at);
      return `${options.punchLabels[p.id]}: ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    });
    const uid = `${shift.templateId}-${shift.extra ? "extra-" : ""}${shift.start}@shiftly.app`;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${formatIcsUtc(shift.start)}`);
    lines.push(`DTEND:${formatIcsUtc(shift.end)}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (options.location?.trim()) {
      lines.push(`LOCATION:${escapeIcsText(options.location.trim())}`);
    }
    if (descLines.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descLines.join("\n"))}`);
    }

    for (const punch of punches) {
      const offsetMinutes = Math.round((punch.at - shift.start) / 60_000);
      const sign = offsetMinutes < 0 ? "-" : "";
      const absMin = Math.abs(offsetMinutes);
      lines.push("BEGIN:VALARM");
      lines.push("ACTION:DISPLAY");
      lines.push(`DESCRIPTION:${escapeIcsText(options.punchLabels[punch.id])}`);
      lines.push(`TRIGGER;RELATED=START:${sign}PT${absMin}M`);
      lines.push("END:VALARM");
    }

    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
