import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { useAuth, useProfile } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/add-shift")({
  head: () => ({
    meta: [
      { title: "Add Shift — Shiftly" },
      { name: "description", content: "Add a shift manually to your schedule." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AddShiftPage,
});

type Template = {
  id: string;
  name: string;
  code: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean | null;
};

function zonedTimeToUtcISOString(dateStr: string, timeStr: string, timeZone: string): string {
  const dateParts = dateStr.split("-").map(Number);
  const year = dateParts[0] ?? 0;
  const month = dateParts[1] ?? 1;
  const day = dateParts[2] ?? 1;
  const timeParts = timeStr.split(":").map(Number);
  const hour = timeParts[0] ?? 0;
  const minute = timeParts[1] ?? 0;
  const asUTC = Date.UTC(year, month - 1, day, hour, minute, 0);

  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const parts = dtf.formatToParts(new Date(asUTC));
    const map: Record<string, string> = {};
    parts.forEach((p) => {
      if (p.type !== "literal") map[p.type] = p.value;
    });
    const hourValue = Number(map["hour"] ?? 0) === 24 ? 0 : Number(map["hour"] ?? 0);
    const asTZ = Date.UTC(
      Number(map["year"] ?? 0),
      Number(map["month"] ?? 1) - 1,
      Number(map["day"] ?? 1),
      hourValue,
      Number(map["minute"] ?? 0),
      Number(map["second"] ?? 0),
    );
    const diff = asUTC - asTZ;
    return new Date(asUTC + diff).toISOString();
  } catch {
    return new Date(asUTC).toISOString();
  }
}

function addOneDay(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function todayLocal(): string {
  return new Date().toISOString().slice(0, 10);
}

function AddShiftPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const navigate = useNavigate();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [date, setDate] = useState(todayLocal());
  const [isDayOff, setIsDayOff] = useState(false);
  const [templateId, setTemplateId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      if (!user) return;
      const { data } = await supabase
        .from("shift_templates")
        .select("id, name, code, start_time, end_time, crosses_midnight")
        .eq("user_id", user.id)
        .eq("enabled", true)
        .order("created_at", { ascending: true });
      setTemplates(data ?? []);
      if (data && data.length > 0) setTemplateId(data[0]?.id ?? "");
      setIsLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function handleSave() {
    if (!user) return;
    if (!isDayOff && !templateId) {
      toast.error(t("addShift.pickTemplate"));
      return;
    }
    setSaving(true);
    try {
      const timezone = profile?.timezone || "UTC";

      const { data: existingSchedule } = await supabase
        .from("work_schedules")
        .select("id")
        .eq("user_id", user.id)
        .eq("source_type", "manual")
        .maybeSingle();

      let scheduleId = existingSchedule?.id ?? null;
      if (!scheduleId) {
        const { data: created, error: createError } = await supabase
          .from("work_schedules")
          .insert({ user_id: user.id, status: "active", source_type: "manual" })
          .select("id")
          .single();
        if (createError) throw createError;
        scheduleId = created.id;
      }

      let payload: TablesInsert<"user_shifts">;
      if (isDayOff) {
        const midnight = zonedTimeToUtcISOString(date, "00:00", timezone);
        payload = {
          user_id: user.id,
          schedule_id: scheduleId,
          shift_template_id: null,
          shift_date: date,
          start_datetime: midnight,
          end_datetime: midnight,
          source: "manual",
          status: "off",
        };
      } else {
        const template = templates.find((tpl) => tpl.id === templateId);
        if (!template) throw new Error("template_not_found");
        const startTime = template.start_time.slice(0, 5);
        const endTime = template.end_time.slice(0, 5);
        const endDateStr = template.crosses_midnight ? addOneDay(date) : date;
        payload = {
          user_id: user.id,
          schedule_id: scheduleId,
          shift_template_id: template.id,
          shift_date: date,
          start_datetime: zonedTimeToUtcISOString(date, startTime, timezone),
          end_datetime: zonedTimeToUtcISOString(endDateStr, endTime, timezone),
          source: "manual",
          status: "confirmed",
        };
      }

      const { error: insertError } = await supabase.from("user_shifts").insert(payload);
      if (insertError) throw insertError;

      toast.success(t("addShift.success"));
      navigate({ to: "/schedule" });
    } catch {
      toast.error(t("common.errorBody"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={t("addShift.title")} subtitle={t("addShift.subtitle")}>
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="shiftDate">{t("addShift.date")}</Label>
          <Input id="shiftDate" type="date" className="h-12" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <label className="surface-card flex items-center gap-3 p-4">
          <input type="checkbox" checked={isDayOff} onChange={(e) => setIsDayOff(e.target.checked)} />
          <span className="text-sm font-semibold text-foreground">{t("review.dayOff")}</span>
        </label>

        {!isDayOff ? (
          isLoading ? (
            <p className="text-sm text-muted-foreground">{t("review.loading")}</p>
          ) : templates.length === 0 ? (
            <div className="surface-card space-y-2 p-4 text-center">
              <p className="text-sm text-muted-foreground">{t("addShift.noTemplates")}</p>
              <Button asChild variant="outline" size="sm">
                <Link to="/shift-templates">{t("shiftTemplates.addNew")}</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="shiftTemplate">{t("addShift.template")}</Label>
              <select
                id="shiftTemplate"
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                className="h-12 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.start_time.slice(0, 5)}–{tpl.end_time.slice(0, 5)})
                  </option>
                ))}
              </select>
            </div>
          )
        ) : null}

        <Button size="lg" className="h-12 w-full" disabled={saving} onClick={handleSave}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : t("common.save")}
        </Button>
      </div>
    </AppShell>
  );
}
