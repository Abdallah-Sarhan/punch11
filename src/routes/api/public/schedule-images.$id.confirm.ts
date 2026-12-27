import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import type { TablesInsert } from "@/integrations/supabase/types";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { ConfirmScheduleInput } from "@/lib/api-schemas/schedule";
import { shiftWindow, zonedTimeToUtcISOString } from "@/lib/shift-times";

export const Route = createFileRoute("/api/public/schedule-images/$id/confirm")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "confirmSchedule",
        summary: "Saves the reviewed days of one person's row as the signed-in person's shifts.",
        input: ConfirmScheduleInput,
        output: z.object({ shifts: z.number().int(), daysOff: z.number().int() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: image, error: imageError } = await supabase
            .from("schedule_images")
            .select("id, schedule_id")
            .eq("id", input.id)
            .maybeSingle();
          if (imageError) throw imageError;
          if (!image?.schedule_id) throw apiError(404, "Schedule image not found");
          const scheduleId = image.schedule_id;

          const { data: profile } = await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle();
          const timezone = profile?.timezone || "UTC";

          const codes = Array.from(new Set(input.days.filter((d) => !d.off).map((d) => d.code)));
          const codeToTemplate = new Map<string, string>();
          if (codes.length > 0) {
            const { data: mappings, error: mappingError } = await supabase
              .from("shift_code_mappings")
              .select("raw_code, shift_template_id")
              .eq("user_id", userId)
              .in("raw_code", codes);
            if (mappingError) throw mappingError;
            for (const row of mappings) if (row.shift_template_id) codeToTemplate.set(row.raw_code, row.shift_template_id);
          }

          const unmapped = codes.filter((code) => !codeToTemplate.has(code));
          const given = new Map(input.codeTimes.map((c) => [c.code, c]));
          const missing = unmapped.find((code) => !given.has(code));
          if (missing) throw apiError(400, `Hours are missing for ${missing}`);

          for (const code of unmapped) {
            const times = given.get(code);
            if (!times) continue;
            const { data: template, error: templateError } = await supabase
              .from("shift_templates")
              .insert({
                user_id: userId,
                name: code,
                code,
                start_time: times.start,
                end_time: times.end,
                crosses_midnight: times.end <= times.start,
                enabled: true,
              })
              .select("id")
              .single();
            if (templateError) throw templateError;
            const { error: mapError } = await supabase
              .from("shift_code_mappings")
              .insert({ user_id: userId, raw_code: code, shift_template_id: template.id });
            if (mapError) throw mapError;
            codeToTemplate.set(code, template.id);
          }

          const templateIds = Array.from(new Set(codeToTemplate.values()));
          const templates = new Map<string, { start_time: string; end_time: string; crosses_midnight: boolean | null }>();
          if (templateIds.length > 0) {
            const { data: rows, error: templateError } = await supabase
              .from("shift_templates")
              .select("id, start_time, end_time, crosses_midnight")
              .in("id", templateIds);
            if (templateError) throw templateError;
            for (const row of rows) templates.set(row.id, row);
          }

          const rows: TablesInsert<"user_shifts">[] = input.days.map((day) => {
            const base = {
              user_id: userId,
              schedule_id: scheduleId,
              shift_date: day.date,
              source: "ai",
              confidence: day.confidence,
            };
            if (day.off) {
              const midnight = zonedTimeToUtcISOString(day.date, "00:00", timezone);
              return { ...base, shift_template_id: null, start_datetime: midnight, end_datetime: midnight, status: "off" };
            }
            const templateId = codeToTemplate.get(day.code);
            const template = templateId ? templates.get(templateId) : undefined;
            if (!templateId || !template) throw apiError(400, `Hours are missing for ${day.code}`);
            const window = shiftWindow(day.date, template.start_time, template.end_time, timezone, template.crosses_midnight);
            return {
              ...base,
              shift_template_id: templateId,
              start_datetime: window.start,
              end_datetime: window.end,
              status: "confirmed",
            };
          });

          const { error: insertError } = await supabase.from("user_shifts").insert(rows);
          if (insertError) throw insertError;

          const { error: scheduleError } = await supabase
            .from("work_schedules")
            .update({ status: "active", selected_employee_name: input.employeeName })
            .eq("id", scheduleId);
          if (scheduleError) throw scheduleError;

          const daysOff = input.days.filter((d) => d.off).length;
          return { shifts: input.days.length - daysOff, daysOff };
        },
      }),
    ),
  },
});
