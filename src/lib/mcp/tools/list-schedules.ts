import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_schedules",
  title: "List my schedules",
  description: "List the signed-in user's uploaded work schedules and their status.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const { data, error } = await supabaseForUser(ctx)
      .from("work_schedules")
      .select("id, name, status, schedule_period_start, schedule_period_end, created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const schedules = (data ?? []).map((s) => ({
      id: s.id,
      name: s.name ?? null,
      status: s.status ?? null,
      period_start: s.schedule_period_start ?? null,
      period_end: s.schedule_period_end ?? null,
      created_at: s.created_at ?? null,
    }));
    return { content: [{ type: "text", text: JSON.stringify(schedules) }], structuredContent: { schedules } };
  },
});
