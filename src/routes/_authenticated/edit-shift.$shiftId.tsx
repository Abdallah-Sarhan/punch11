import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, Trash2 } from "lucide-react";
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

export const Route = createFileRoute("/_authenticated/edit-shift/$shiftId")({
  component: EditShiftPage,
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

function EditShiftPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const { shiftId } = Route.useParams();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [date, setDate] = useState("");
  const [isDayOff, setIsDayOff] = useState(false);
  const [templateId, setTemplateId] = useState<string>("");
  const [scheduleId, setScheduleId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function load() {
      if (!user) return;
      const [{ data: shift }, { data: tpl }] = await Promise.all([
        supabase
          .from("user_shifts")
          .select("id, shift_date, status, shift_template_id, schedule_id")
          .eq("id", shiftId)
          .single(),
        supabase
          .from("shift_templates")
          .select("id, name, code, start_time, end_time, crosses_midnight")
          .eq("user_id", user.id)
          .eq("enabled", true)
          .order("created_at", { ascending: true }),
      ]);

      if (!shift) {
        setNotFound(true);
        setIsLoading(false);
        return;
      }

      setTemplates(tpl ?? []);
      setDate(shift.shift_date);
      setIsDayOff(shift.status === "off");
      setScheduleId(shift.schedule_id);
      setTemplateId(shift.shift_template_id ?? (tpl && tpl.length > 0 ? (tpl[0]?.id ?? "") : ""));
      setIsLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shiftId, user?.id]);

  async function handleSave() {
    if (!user) return;
    if (!isDayOff && !templateId) {
      toast.error(t("addShift.pickTemplate"));
      return;
    }
    setSaving(true);
    try {
      const timezone = profile?.timezone || "UTC";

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

      // Delete the old row (and its stale notifications) then insert a fresh
      // one so the existing "generate notifications on insert" trigger
      // recomputes everything correctly for the new date/time.
      await supabase.from("scheduled_notifications").delete().eq("shift_id", shiftId);
      const { error: deleteError } = await supabase.from("user_shifts").delete().eq("id", shiftId);
      if (deleteError) throw deleteError;

      const { error: insertError } = await supabase.from("user_shifts").insert(payload);
      if (insertError) throw insertError;

      toast.success(t("common.save"));
      navigate({ to: "/schedule" });
    } catch {
      toast.error(t("common.errorBody"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await supabase.from("scheduled_notifications").delete().eq("shift_id", shiftId);
      const { error } = await supabase.from("user_shifts").delete().eq("id", shiftId);
      if (error) throw error;
      toast.success(t("addShift.deleted"));
      navigate({ to: "/schedule" });
    } catch {
      toast.error(t("common.errorBody"));
    } finally {
      setDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <AppShell title={t("addShift.editTitle")}>
        <div className="flex justify-center py-12">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  if (notFound) {
    return (
      <AppShell title={t("addShift.editTitle")}>
        <p className="text-sm text-muted-foreground">{t("review.notReady")}</p>
      </AppShell>
    );
  }

  return (
    <AppShell title={t("addShift.editTitle")}>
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
          templates.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("addShift.noTemplates")}</p>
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

        <Button
          variant="outline"
          size="lg"
          className="h-12 w-full gap-2 text-destructive"
          disabled={deleting}
          onClick={handleDelete}
        >
          {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          {t("addShift.delete")}
        </Button>
      </div>
    </AppShell>
  );
}
