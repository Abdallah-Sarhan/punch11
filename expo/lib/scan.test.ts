import { describe, expect, test } from "bun:test";

import { builtinTemplates } from "./plan";
import {
  buildConfirmPayload,
  extractedDaysToReview,
  formatTimeMinutes,
  inferUploadMeta,
  isLowConfidence,
  matchEmployeeIndex,
  MAX_UPLOAD_BYTES,
  parseTimeMinutes,
  reviewRowsToPlans,
  scanErrorKind,
} from "./scan";

const templates = builtinTemplates();

describe("inferUploadMeta", () => {
  test("accepts standard image MIME types and normalizes jpg", () => {
    expect(inferUploadMeta({ filename: "roster.jpg", mimeType: "image/jpg", size: 2048 })).toEqual({
      ok: true,
      filename: "roster.jpg",
      contentType: "image/jpeg",
      size: 2048,
    });
  });

  test("falls back to extension when MIME type is absent", () => {
    expect(inferUploadMeta({ filename: "schedule.HEIC", mimeType: "", size: 1024 })).toEqual({
      ok: true,
      filename: "schedule.HEIC",
      contentType: "image/heic",
      size: 1024,
    });
  });

  test("accepts PDF files and rejects unsupported types", () => {
    expect(inferUploadMeta({ filename: "duty.pdf", mimeType: "application/pdf", size: 5000 }).ok).toBe(true);
    expect(inferUploadMeta({ filename: "notes.txt", mimeType: "text/plain", size: 100 })).toEqual({
      ok: false,
      reason: "type",
    });
  });

  test("rejects files over 10 MB", () => {
    expect(inferUploadMeta({ filename: "huge.png", mimeType: "image/png", size: MAX_UPLOAD_BYTES + 1 })).toEqual({
      ok: false,
      reason: "size",
    });
  });
});

describe("matchEmployeeIndex", () => {
  const employees = [
    { name: "Ahmed Ali", identifier: "102", days: [] },
    { name: "Sara Hassan", identifier: "205", days: [] },
  ];

  test("prefers exact staff number match", () => {
    expect(matchEmployeeIndex(employees, { name: "Ahmed Ali", staffNumber: "205" })).toBe(1);
  });

  test("matches roster name or partial name", () => {
    expect(matchEmployeeIndex(employees, { rosterName: "sara hassan" })).toBe(1);
    expect(matchEmployeeIndex(employees, { name: "Ahmed" })).toBe(0);
    expect(matchEmployeeIndex(employees, { name: "Mona" })).toBeNull();
  });
});

describe("time helpers", () => {
  test("parses and formats HH:MM", () => {
    expect(parseTimeMinutes("07:30")).toBe(450);
    expect(parseTimeMinutes("22:00")).toBe(1320);
    expect(parseTimeMinutes("25:00")).toBeNull();
    expect(formatTimeMinutes(450)).toBe("07:30");
    expect(formatTimeMinutes(1320)).toBe("22:00");
  });

  test("flags low confidence scores below 0.7", () => {
    expect(isLowConfidence(0.5)).toBe(true);
    expect(isLowConfidence(0.7)).toBe(false);
    expect(isLowConfidence(null)).toBe(false);
  });
});

describe("extractedDaysToReview", () => {
  test("maps known account codes, standard codes, spelled hours, and Arabic off days", () => {
    const rows = extractedDaysToReview(
      [
        { date: "2026-12-28", code: "C1", confidence: 0.9 },
        { date: "2026-12-29", code: "M", confidence: 0.95 },
        { date: "2026-12-30", code: "7-2", confidence: 0.6 },
        { date: "2026-12-31", code: "راحة", confidence: 0.85 },
        { date: "2027-01-01", code: "ZZ", confidence: 0.55 },
      ],
      [{ code: "C1", start: "08:30", end: "16:30" }],
      templates,
    );

    expect(rows[0]).toMatchObject({ date: "2026-12-28", code: "C1", off: false, start: 510, end: 990, matchedKnown: true });
    expect(rows[1]).toMatchObject({ date: "2026-12-29", code: "M", off: false, templateId: "morning", matchedKnown: true });
    expect(rows[2]).toMatchObject({ date: "2026-12-30", code: "7-2", off: false, start: 420, end: 840, matchedKnown: true });
    expect(rows[3]).toMatchObject({ date: "2026-12-31", code: "راحة", off: true, templateId: "off", matchedKnown: true });
    expect(rows[4]).toMatchObject({ date: "2027-01-01", code: "ZZ", off: false, templateId: "custom", matchedKnown: false });
  });
});

describe("reviewRowsToPlans & buildConfirmPayload", () => {
  test("converts review rows into planner entries and confirm payload", () => {
    const rows = extractedDaysToReview(
      [
        { date: "2026-12-28", code: "M", confidence: 0.9 },
        { date: "2026-12-29", code: "ER", confidence: 0.8 },
        { date: "2026-12-30", code: "إجازة", confidence: 0.95 },
      ],
      [{ code: "M", start: "07:00", end: "14:00" }],
      templates,
    );

    const plans = reviewRowsToPlans(rows, templates);
    expect(plans).toEqual([
      { key: "2026-12-28", plan: { templateId: "morning" } },
      { key: "2026-12-29", plan: { templateId: "custom" } },
      { key: "2026-12-30", plan: { templateId: "leave" } },
    ]);

    const payload = buildConfirmPayload("img-1", "Sara", rows, [{ code: "M", start: "07:00", end: "14:00" }], templates);
    expect(payload.id).toBe("img-1");
    expect(payload.employeeName).toBe("Sara");
    expect(payload.days).toHaveLength(3);
    expect(payload.days[2].off).toBe(true);
    expect(payload.codeTimes).toEqual([{ code: "ER", start: "08:00", end: "16:00" }]);
  });
});

describe("scanErrorKind", () => {
  test("classifies backend, auth, size, unreadable, and generic errors", () => {
    expect(scanErrorKind({ name: "BackendUnavailableError" })).toBe("backend");
    expect(scanErrorKind({ name: "ApiError", status: 401 })).toBe("auth");
    expect(scanErrorKind({ name: "ApiError", status: 413 })).toBe("tooLarge");
    expect(scanErrorKind({ name: "ApiError", status: 422 })).toBe("unreadable");
    expect(scanErrorKind(new Error("boom"))).toBe("generic");
  });
});
