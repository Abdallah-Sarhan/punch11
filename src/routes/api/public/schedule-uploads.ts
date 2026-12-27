import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { MAX_UPLOAD_BYTES, UPLOAD_TYPES } from "@/lib/api-schemas/schedule";

export const Route = createFileRoute("/api/public/schedule-uploads")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createScheduleUpload",
        summary: "A one-time address the phone sends a schedule photo or PDF to, inside the person's own folder.",
        input: z.object({
          filename: z.string().trim().min(1).max(200),
          contentType: z.enum(UPLOAD_TYPES),
          size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
        }),
        output: z.object({ path: z.string(), uploadUrl: z.url() }),
        handler: async ({ input, supabase, userId }) => {
          const safeName = input.filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
          const path = `${userId}/${Date.now()}-${safeName}`;
          const { data, error } = await supabase.storage.from("schedule-images").createSignedUploadUrl(path);
          if (error || !data) {
            console.error("[api] createScheduleUpload: signed upload address refused", error);
            throw apiError(403, "Upload not allowed");
          }
          return { path, uploadUrl: data.signedUrl };
        },
      }),
    ),
  },
});
