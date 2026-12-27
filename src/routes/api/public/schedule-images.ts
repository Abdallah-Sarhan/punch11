import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/schedule-images")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "registerScheduleImage",
        summary: "Records an uploaded schedule file on the person's draft schedule.",
        input: z.object({ path: z.string().min(1).max(400), filename: z.string().trim().min(1).max(200) }),
        output: z.object({ imageId: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          if (!input.path.startsWith(`${userId}/`) || input.path.includes("..")) throw apiError(403, "Not allowed");

          const { data: drafts, error: findError } = await supabase
            .from("work_schedules")
            .select("id")
            .eq("user_id", userId)
            .eq("status", "draft")
            .order("created_at", { ascending: false })
            .limit(1);
          if (findError) throw findError;

          let scheduleId = drafts[0]?.id;
          if (!scheduleId) {
            const { data: created, error: createError } = await supabase
              .from("work_schedules")
              .insert({ user_id: userId, status: "draft", source_type: "image" })
              .select("id")
              .single();
            if (createError) throw createError;
            scheduleId = created.id;
          }

          const { data: image, error: insertError } = await supabase
            .from("schedule_images")
            .insert({ schedule_id: scheduleId, user_id: userId, storage_path: input.path, original_filename: input.filename })
            .select("id")
            .single();
          if (insertError) throw insertError;
          return { imageId: image.id };
        },
      }),
    ),
  },
});
