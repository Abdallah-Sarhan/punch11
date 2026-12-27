import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Shift } from "@/lib/api-schemas/schedule";

const DAY = 24 * 60 * 60 * 1000;

export const Route = createFileRoute("/api/public/shifts")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listShifts",
        summary: "The signed-in person's working shifts from yesterday on; days off are left out.",
        output: z.object({ shifts: z.array(Shift) }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase
            .from("user_shifts")
            .select("id, start_datetime, end_datetime, status, shift_templates(name, code)")
            .neq("status", "off")
            .gte("end_datetime", new Date(Date.now() - DAY).toISOString())
            .order("start_datetime", { ascending: true })
            .limit(300);
          if (error) throw error;
          return {
            shifts: data.map((row) => ({
              id: row.id,
              start: new Date(row.start_datetime).toISOString(),
              end: new Date(row.end_datetime).toISOString(),
              label: row.shift_templates?.name || row.shift_templates?.code || null,
            })),
          };
        },
      }),
    ),
  },
});
