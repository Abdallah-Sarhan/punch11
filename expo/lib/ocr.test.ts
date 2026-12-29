import { describe, expect, test } from "bun:test";

import { ocrLinesToRosterText, registerNativeOcrReader, recognizeTextOnDevice } from "./ocr";
import { parseRoster } from "./roster";

describe("ocrLinesToRosterText", () => {
  test("groups lines by row and sorts LTR cells into tab-separated text readable by parseRoster", () => {
    const text = ocrLinesToRosterText([
      { text: "Tue", x: 240, y: 12, height: 20 },
      { text: "Name", x: 10, y: 10, height: 20 },
      { text: "Mon", x: 140, y: 11, height: 20 },
      { text: "M", x: 145, y: 50, height: 20 },
      { text: "Sara", x: 12, y: 52, height: 20 },
      { text: "OFF", x: 238, y: 51, height: 20 },
    ]);

    expect(text).toBe("Name\tMon\tTue\nSara\tM\tOFF");
    const table = parseRoster(text);
    expect(table?.names).toEqual(["Sara"]);
    expect(table?.days).toEqual(["Mon", "Tue"]);
    expect(table?.cells).toEqual([["M", "OFF"]]);
  });

  test("sorts cells right-to-left when rtl is true", () => {
    const text = ocrLinesToRosterText(
      [
        { text: "سارة", x: 250, y: 50, height: 20 },
        { text: "صباحي", x: 120, y: 50, height: 20 },
        { text: "راحة", x: 20, y: 50, height: 20 },
      ],
      { rtl: true },
    );
    expect(text).toBe("سارة\tصباحي\tراحة");
  });

  test("returns empty string for blank input", () => {
    expect(ocrLinesToRosterText([])).toBe("");
    expect(ocrLinesToRosterText([{ text: "   ", x: 0, y: 0 }])).toBe("");
  });
});

describe("recognizeTextOnDevice", () => {
  test("uses a registered native reader when provided", async () => {
    registerNativeOcrReader(async () => [
      { text: "Name", x: 0, y: 0 },
      { text: "Mon", x: 100, y: 0 },
      { text: "Omar", x: 0, y: 40 },
      { text: "N", x: 100, y: 40 },
    ]);
    try {
      const result = await recognizeTextOnDevice("file:///roster.jpg");
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.text).toBe("Name\tMon\nOmar\tN");
    } finally {
      registerNativeOcrReader(null);
    }
  });

  test("reports unavailable when neither native reader nor browser TextDetector exists", async () => {
    registerNativeOcrReader(null);
    const result = await recognizeTextOnDevice("file:///roster.jpg");
    expect(result).toEqual({ ok: false, reason: "unavailable" });
  });
});
