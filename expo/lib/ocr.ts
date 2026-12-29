// On-device text recognition helper: converts bounding-box OCR lines into
// tab-separated roster rows for `parseRoster()`, and calls the browser's
// built-in TextDetector API (or an optionally registered native ML Kit / Vision
// adapter) so photos never leave the device.

export interface OcrLine {
  text: string;
  /** Top-left Y position in pixels (used to cluster cells on the same row). */
  y: number;
  /** Top-left X position in pixels (used to order cells across each row). */
  x: number;
  /** Line height in pixels, used to derive row clustering tolerance. */
  height?: number;
}

export type OnDeviceOcrResult =
  | { ok: true; text: string; lines: OcrLine[] }
  | { ok: false; reason: "unavailable" | "empty" | "error" };

export type NativeOcrReader = (uri: string) => Promise<OcrLine[]>;

let nativeReader: NativeOcrReader | null = null;

/** Registers a native on-device reader (e.g. ML Kit on Android or Apple Vision on iOS). */
export function registerNativeOcrReader(reader: NativeOcrReader | null): void {
  nativeReader = reader;
}

/**
 * Groups recognized OCR lines by visual row (similar Y coordinate), orders cells
 * across each row (LTR or RTL), and joins them with tabs so `parseRoster()`
 * can read the table directly on the device.
 */
export function ocrLinesToRosterText(
  lines: readonly OcrLine[],
  options: { rtl?: boolean } = {},
): string {
  const clean = lines
    .map((line) => ({
      text: line.text.trim(),
      x: line.x,
      y: line.y,
      height: line.height && line.height > 0 ? line.height : 20,
    }))
    .filter((line) => line.text.length > 0);
  if (!clean.length) return "";

  const sortedByY = [...clean].sort((a, b) => a.y - b.y);
  const rows: { anchorY: number; tolerance: number; items: typeof clean }[] = [];

  for (const item of sortedByY) {
    const tol = Math.max(8, item.height * 0.6);
    const match = rows.find((row) => Math.abs(item.y - row.anchorY) <= Math.max(row.tolerance, tol));
    if (match) {
      match.items.push(item);
      match.anchorY =
        match.items.reduce((sum, entry) => sum + entry.y, 0) / match.items.length;
    } else {
      rows.push({ anchorY: item.y, tolerance: tol, items: [item] });
    }
  }

  return rows
    .sort((a, b) => a.anchorY - b.anchorY)
    .map((row) =>
      row.items
        .sort((a, b) => (options.rtl ? b.x - a.x : a.x - b.x))
        .map((item) => item.text)
        .join("\t"),
    )
    .join("\n");
}

interface TextDetectorResult {
  rawValue?: string;
  boundingBox?: { x?: number; y?: number; height?: number };
}

interface TextDetectorInstance {
  detect(source: unknown): Promise<TextDetectorResult[]>;
}

/**
 * Attempts to read text from a local photo URI strictly on the device:
 * 1) Uses a registered native reader (Google ML Kit / Apple Vision) when linked.
 * 2) On browsers with the Shape Detection `TextDetector` API, reads locally in-browser.
 * Never uploads the photo.
 */
export async function recognizeTextOnDevice(
  uri: string,
  options: { rtl?: boolean } = {},
): Promise<OnDeviceOcrResult> {
  try {
    if (nativeReader) {
      const lines = await nativeReader(uri);
      const text = ocrLinesToRosterText(lines, options);
      return text ? { ok: true, text, lines } : { ok: false, reason: "empty" };
    }

    const g = globalThis as {
      TextDetector?: new () => TextDetectorInstance;
      createImageBitmap?: (blob: Blob) => Promise<unknown>;
    };
    if (typeof g.TextDetector !== "function" || typeof g.createImageBitmap !== "function") {
      return { ok: false, reason: "unavailable" };
    }

    const res = await fetch(uri);
    const blob = await res.blob();
    const bitmap = await g.createImageBitmap(blob);
    const detector = new g.TextDetector();
    const blocks = await detector.detect(bitmap);
    const lines: OcrLine[] = blocks
      .filter((b) => typeof b.rawValue === "string" && b.rawValue.trim().length > 0)
      .map((b) => ({
        text: b.rawValue!.trim(),
        x: b.boundingBox?.x ?? 0,
        y: b.boundingBox?.y ?? 0,
        height: b.boundingBox?.height ?? 20,
      }));
    const text = ocrLinesToRosterText(lines, options);
    return text ? { ok: true, text, lines } : { ok: false, reason: "empty" };
  } catch {
    return { ok: false, reason: "error" };
  }
}

/** True when an on-device OCR reader (native ML Kit/Vision or browser TextDetector) is available. */
export function hasOnDeviceOcr(): boolean {
  if (nativeReader) return true;
  const g = globalThis as { TextDetector?: unknown; createImageBitmap?: unknown };
  return typeof g.TextDetector === "function" && typeof g.createImageBitmap === "function";
}
