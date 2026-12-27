import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { ScheduleAnalysis, readAnalysis } from "@/lib/api-schemas/schedule";

export const Route = createFileRoute("/api/public/schedule-images/$id/analysis")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "analyzeScheduleImage",
        summary: "Reads the people and their shift codes from an uploaded schedule; a schedule already read is not read again.",
        input: z.object({ id: z.uuid() }),
        output: ScheduleAnalysis,
        handler: async ({ input, supabase, userId }) => {
          const { data: image, error } = await supabase
            .from("schedule_images")
            .select("id, analysis_status, raw_ai_result")
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!image) throw apiError(404, "Schedule image not found");

          let raw: unknown = image.analysis_status === "done" ? image.raw_ai_result : null;
          if (!raw) {
            const { data, error: analyzeError } = await supabase.functions.invoke("analyze-schedule", {
              body: { scheduleImageId: input.id },
            });
            if (analyzeError) {
              console.error("[api] analyzeScheduleImage: analysis failed", analyzeError);
              throw apiError(422, "Schedule could not be read");
            }
            raw = (data as { result?: unknown } | null)?.result ?? null;
          }

          const employees = readAnalysis(raw);
          const codes = Array.from(new Set(employees.flatMap((e) => e.days.map((d) => d.code))));
          if (codes.length === 0) return { employees, knownCodes: [] };

          const { data: mappings, error: mappingError } = await supabase
            .from("shift_code_mappings")
            .select("raw_code, shift_templates(start_time, end_time)")
            .eq("user_id", userId)
            .in("raw_code", codes);
          if (mappingError) throw mappingError;

          const known = new Map<string, { code: string; start: string; end: string }>();
          for (const row of mappings) {
            const template = row.shift_templates;
            if (!template) continue;
            known.set(row.raw_code, {
              code: row.raw_code,
              start: template.start_time.slice(0, 5),
              end: template.end_time.slice(0, 5),
            });
          }
          return { employees, knownCodes: Array.from(known.values()) };
        },
      }),
    ),
  },
});
