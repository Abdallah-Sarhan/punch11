import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/shifts/$id")({
  server: {
    handlers: apiHandlers(
      apiDelete({
        name: "deleteShift",
        summary: "Removes one of the person's shifts; its reminders go with it.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.from("user_shifts").delete().eq("id", input.id).select("id");
          if (error) throw error;
          if (data.length === 0) throw apiError(404, "Shift not found");
          return { id: input.id };
        },
      }),
    ),
  },
});
