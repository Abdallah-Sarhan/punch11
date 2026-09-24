import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_upcoming_shifts",
  title: "List upcoming shifts",
  description: "List the signed-in user's upcoming work shifts, soonest first.",
  inputSchema: {
    limit: z.number().int().min(1).max(50).optional().describe("Max shifts to return (default 10)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    const { data, error } = await supabaseForUser(ctx)
      .from("user_shifts")
      .select("id, shift_date, start_datetime, end_datetime, status, notes")
      .gte("end_datetime", new Date().toISOString())
      .order("start_datetime", { ascending: true })
      .limit(limit ?? 10);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const shifts = (data ?? []).map((s) => ({
      id: s.id,
      shift_date: s.shift_date,
      start: s.start_datetime,
      end: s.end_datetime,
      status: s.status ?? null,
      notes: s.notes ?? null,
    }));
    return {
      content: [{ type: "text", text: shifts.length ? JSON.stringify(shifts) : "No upcoming shifts." }],
      structuredContent: { shifts },
    };
  },
});
