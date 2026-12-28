// Reading a pasted roster: the people in the first column, the days across the
// top, and a shift code in each cell. Pure functions, no react-native imports,
// so `bun test` can run them.

import { dateKey, dayFromKey, type DayPlan, type ShiftKind, type ShiftTemplate } from "./plan";

/** A roster as the person pasted it, with the day columns worked out. */
export interface RosterTable {
  /** The people down the first column, in the order they appear. */
  names: string[];
  /** What each day column is headed with, as written; may be empty. */
  days: string[];
  /** `cells[row][day]`, trimmed. A row shorter than the header is padded. */
  cells: string[][];
}

/** Cells are pasted from a spreadsheet, so they come tab separated, or from a CSV. */
const SEPARATOR = /\t|,|;|\s{2,}/;

const DAY_CELL = /^(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?$/;

const WEEKDAYS: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
  "الأحد": 0,
  "الاحد": 0,
  "الاثنين": 1,
  "الإثنين": 1,
  "الثلاثاء": 2,
  "الأربعاء": 3,
  "الاربعاء": 3,
  "الخميس": 4,
  "الجمعة": 5,
  "السبت": 6,
};

/** The weekday a header names, or null when it names none. */
function weekdayOf(cell: string): number | null {
  const key = cell.trim().toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return key in WEEKDAYS ? WEEKDAYS[key] : null;
}

/** True for a cell that reads as a date ("1/12", "01-12-2026") or as a weekday. */
function looksLikeDay(cell: string): boolean {
  return DAY_CELL.test(cell.trim()) || weekdayOf(cell) !== null;
}

/**
 * Reads pasted roster text. The first row becomes the day headers when it has two or more day-like
 * cells after the first column; otherwise every row is a person and the columns are days.
 * Returns null when there is nothing to read.
 */
export function parseRoster(text: string): RosterTable | null {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  const rows = lines.map((line) => line.split(SEPARATOR).map((cell) => cell.trim()));
  const width = Math.max(...rows.map((row) => row.length));
  if (width < 2) return null;

  const padded = rows.map((row) => [...row, ...Array<string>(width - row.length).fill("")]);
  const head = padded[0].slice(1);
  const headed = head.filter(looksLikeDay).length >= 2;
  const names = (headed ? padded.slice(1) : padded)
    .map((row) => row[0])
    .filter((name, i, all) => name.length > 0 && all.indexOf(name) === i);
  if (!names.length) return null;

  return {
    names,
    days: headed ? head : Array<string>(width - 1).fill(""),
    cells: (headed ? padded.slice(1) : padded).map((row) => row.slice(1)),
  };
}

/** The dates a roster's day columns stand for, so the seven days land on the right week. */
export function rosterDates(table: RosterTable, today: Date | number): string[] {
  const base = new Date(today);
  base.setHours(0, 0, 0, 0);
  const out: string[] = [];
  for (let i = 0; i < Math.max(table.days.length, 7); i++) {
    const written = table.days[i]?.trim();
    const last = out.length ? dayFromKey(out[out.length - 1]) : null;
    if (written) {
      const date = DAY_CELL.exec(written);
      if (date) {
        // Day first, as rosters are written here.
        const day = Number(date[1]);
        const month = Number(date[2]);
        const year = date[3] ? Number(date[3].length === 2 ? `20${date[3]}` : date[3]) : base.getFullYear();
        const found = new Date(year, month - 1, day);
        if (found.getMonth() === month - 1) {
          out.push(dateKey(found));
          continue;
        }
      }
      const weekday = weekdayOf(written);
      if (weekday !== null) {
        const found = new Date(base);
        found.setDate(found.getDate() + ((weekday - base.getDay() + 7) % 7));
        out.push(dateKey(found));
        continue;
      }
    }
    const day = last ?? new Date(base);
    if (last) day.setDate(day.getDate() + 1);
    else day.setDate(base.getDate() + i);
    out.push(dateKey(day));
  }
  return out;
}

/** What a shift cell says: a kind of shift, or the hours it runs. */
export interface RosterCode {
  kind: ShiftKind;
  /** Minutes after midnight, when the cell spelled out its hours. */
  start?: number;
  end?: number;
}

const KIND_BY_WORD: Record<string, ShiftKind> = {
  m: "morning",
  am: "morning",
  mor: "morning",
  morning: "morning",
  early: "morning",
  ص: "morning",
  صباح: "morning",
  صباحي: "morning",
  e: "evening",
  pm: "evening",
  eve: "evening",
  evening: "evening",
  late: "evening",
  مساء: "evening",
  مسائي: "evening",
  n: "night",
  night: "night",
  noc: "night",
  ليلي: "night",
  ليل: "night",
  d: "onCall",
  oc: "onCall",
  oncall: "onCall",
  call: "onCall",
  مناوبة: "onCall",
  مناوب: "onCall",
  o: "off",
  off: "off",
  r: "off",
  rest: "off",
  x: "off",
  راحة: "off",
  ر: "off",
  l: "leave",
  lv: "leave",
  leave: "leave",
  holiday: "leave",
  إجازة: "leave",
  اجازه: "leave",
  إجازه: "leave",
  s: "sleeping",
  sleep: "sleeping",
  نوم: "sleeping",
};

/** "7-2", "07:00-14:00", "7 to 2": the hours a cell spells out, in minutes after midnight. */
function hoursIn(code: string): { start: number; end: number } | null {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(?:-|–|to|إلى|الى)\s*(\d{1,2})(?::(\d{2}))?$/.exec(
    code.trim().toLowerCase(),
  );
  if (!match) return null;
  // A colon means the roster wrote a clock, so the hours are already 24-hour; "7-2" is shorthand.
  const spelled = Boolean(match[2] ?? match[4]);
  const hour = (h: string) => Number(h);
  let start = hour(match[1]);
  let end = hour(match[3]);
  if (!spelled) {
    // Rosters write 7–2 for a morning and 2–10 for an evening, so a small hour is afternoon work.
    if (start <= 6) start += 12;
    if (end <= 6) end += 12;
    // "2-10" is an evening: the end follows the start through the afternoon.
    if (end <= start && end < 12) end += 12;
  }
  if (start >= 24 || end > 24) return null;
  const startMinute = match[2] ? Number(match[2]) : 0;
  const endMinute = match[4] ? Number(match[4]) : 0;
  return { start: start * 60 + startMinute, end: end * 60 + endMinute };
}

/** Reads one cell: a shift code, spelled hours, or nothing at all. */
export function codeShift(code: string): RosterCode | null {
  const cell = code.trim();
  if (!cell) return null;
  const hours = hoursIn(cell);
  if (hours) return { kind: "custom", ...hours };
  const word = cell.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const kind = KIND_BY_WORD[word] ?? KIND_BY_WORD[word.replace(/shift|وردية/g, "")];
  return kind ? { kind } : null;
}

/** Which saved shift to put on a day, falling back to the plain custom shift for spelled hours. */
export function templateFor(code: RosterCode, templates: readonly ShiftTemplate[]): ShiftTemplate | null {
  const same = templates.filter((t) => t.kind === code.kind);
  if (code.kind === "custom" && code.start !== undefined && code.end !== undefined) {
    return same.find((t) => t.builtin) ?? same[0] ?? templates.find((t) => t.id === "custom") ?? null;
  }
  return same.find((t) => t.builtin) ?? same[0] ?? null;
}

/**
 * The plan a picked row suggests: one entry per day column, soonest first, skipping days the roster
 * leaves empty or writes something the app cannot read.
 */
export function suggestPlans(
  table: RosterTable,
  row: number,
  templates: readonly ShiftTemplate[],
  today: Date | number,
): { key: string; plan: DayPlan }[] {
  const dates = rosterDates(table, today);
  const cells = table.cells[row] ?? [];
  const out: { key: string; plan: DayPlan }[] = [];
  for (let i = 0; i < dates.length; i++) {
    const code = codeShift(cells[i] ?? "");
    if (!code) continue;
    const template = templateFor(code, templates);
    if (!template) continue;
    const plan: DayPlan = { templateId: template.id };
    if (code.start !== undefined && code.end !== undefined) {
      plan.start = code.start;
      plan.end = code.end;
    }
    out.push({ key: dates[i], plan });
  }
  return out;
}
