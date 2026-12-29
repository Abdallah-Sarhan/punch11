import { describe, expect, test } from "bun:test";

import { backupText, readBackup } from "./backup";

const saved = {
  lang: "ar",
  templates: [{ id: "morning" }],
  plans: { "2026-12-28": { templateId: "morning" }, "2026-12-29": { templateId: "night" } },
  reminders: [{ id: "r1" }],
  leaves: [],
  leaveAllowance: 30,
  profile: { name: "Sara" },
};

describe("backupText", () => {
  test("stamps the text and keeps the saved keys", () => {
    const text = backupText(saved);
    const parsed = JSON.parse(text);
    expect(parsed.app).toBe("shiftly.backup");
    expect(parsed.version).toBe(1);
    expect(parsed.data.plans).toEqual(saved.plans);
  });

  test("leaves out state that is not saved, such as readiness", () => {
    const parsed = JSON.parse(backupText({ ...saved, ready: true, testAt: 12 }));
    expect("ready" in parsed.data).toBe(false);
    expect("testAt" in parsed.data).toBe(false);
  });
});

describe("readBackup", () => {
  test("reads back what was written", () => {
    const result = readBackup(backupText(saved));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.plans).toEqual(saved.plans);
    expect(result.data.leaveAllowance).toBe(30);
    expect(result.counts).toEqual({ days: 2, shifts: 1, reminders: 1, leaves: 0 });
  });

  test("preserves extraPlans (second shifts) and counts unique days", () => {
    const withExtra = {
      ...saved,
      extraPlans: {
        "2026-12-28": { templateId: "evening" },
        "2026-12-30": { templateId: "onCall" },
      },
    };
    const result = readBackup(backupText(withExtra));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.extraPlans).toEqual(withExtra.extraPlans);
    expect(result.counts.days).toBe(3);
  });

  test("asks for text when it is empty", () => {
    expect(readBackup("   ")).toEqual({ ok: false, reason: "empty" });
  });

  test("rejects text that is not JSON", () => {
    expect(readBackup("Shiftly backup")).toEqual({ ok: false, reason: "json" });
  });

  test("rejects JSON from another app", () => {
    expect(readBackup(JSON.stringify({ app: "other", version: 1, data: {} }))).toEqual({
      ok: false,
      reason: "app",
    });
  });

  test("rejects a backup written by a newer app", () => {
    expect(readBackup(JSON.stringify({ app: "shiftly.backup", version: 9, data: {} }))).toEqual({
      ok: false,
      reason: "version",
    });
  });

  test("drops keys this app does not know", () => {
    const text = JSON.stringify({
      app: "shiftly.backup",
      version: 1,
      data: { plans: {}, unknown: { a: 1 }, leaveAllowance: "30" },
    });
    const result = readBackup(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.keys(result.data)).toEqual(["plans"]);
  });

  test("keeps only the two languages it has", () => {
    const text = JSON.stringify({ app: "shiftly.backup", version: 1, data: { lang: "fr" } });
    const result = readBackup(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.lang).toBeUndefined();
  });
});
