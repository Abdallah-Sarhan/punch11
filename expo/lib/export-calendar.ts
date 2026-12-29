// Platform-aware helper to export a generated .ics calendar string:
// downloads a real .ics file on web, and shares on iOS/Android via Share API.

import { Platform, Share } from "react-native";

export async function exportCalendarIcs(icsText: string, filename = "shiftly-schedule.ics"): Promise<boolean> {
  if (Platform.OS === "web") {
    try {
      const g = globalThis as {
        Blob?: new (parts: string[], opts: { type: string }) => Blob;
        URL?: { createObjectURL(b: Blob): string; revokeObjectURL(u: string): void };
        document?: {
          createElement(tag: string): { href: string; download: string; click(): void; remove(): void };
          body: { appendChild(el: unknown): void };
        };
      };
      if (!g.Blob || !g.URL || !g.document) return false;
      const blob = new g.Blob([icsText], { type: "text/calendar;charset=utf-8" });
      const url = g.URL.createObjectURL(blob);
      const link = g.document.createElement("a");
      link.href = url;
      link.download = filename;
      g.document.body.appendChild(link);
      link.click();
      link.remove();
      g.URL.revokeObjectURL(url);
      return true;
    } catch {
      return false;
    }
  }

  try {
    await Share.share({
      title: filename,
      message: icsText,
    });
    return true;
  } catch {
    return false;
  }
}
