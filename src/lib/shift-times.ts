// Pure shift-time rules shared by the phone app's API: no server imports, so `bun test` can run them.

/** The UTC instant of a wall-clock date ("YYYY-MM-DD") and time ("HH:MM") in an IANA time zone. */
export function zonedTimeToUtcISOString(dateStr: string, timeStr: string, timeZone: string): string {
  const dateParts = dateStr.split("-").map(Number);
  const timeParts = timeStr.split(":").map(Number);
  const asUTC = Date.UTC(dateParts[0] ?? 0, (dateParts[1] ?? 1) - 1, dateParts[2] ?? 1, timeParts[0] ?? 0, timeParts[1] ?? 0, 0);
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(new Date(asUTC));
    const map: Record<string, number> = {};
    for (const p of parts) if (p.type !== "literal") map[p.type] = Number(p.value);
    const hour = map["hour"] === 24 ? 0 : (map["hour"] ?? 0);
    const asTZ = Date.UTC(map["year"] ?? 0, (map["month"] ?? 1) - 1, map["day"] ?? 1, hour, map["minute"] ?? 0, map["second"] ?? 0);
    return new Date(asUTC + (asUTC - asTZ)).toISOString();
  } catch {
    // An unknown time zone is read as UTC.
    return new Date(asUTC).toISOString();
  }
}

export function addOneDay(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Start and end instants of a shift on `date`; an end at or before the start is the next day. */
export function shiftWindow(
  date: string,
  startTime: string,
  endTime: string,
  timeZone: string,
  crossesMidnight?: boolean | null,
): { start: string; end: string } {
  const start = startTime.slice(0, 5);
  const end = endTime.slice(0, 5);
  const crosses = crossesMidnight ?? end <= start;
  return {
    start: zonedTimeToUtcISOString(date, start, timeZone),
    end: zonedTimeToUtcISOString(crosses ? addOneDay(date) : date, end, timeZone),
  };
}
