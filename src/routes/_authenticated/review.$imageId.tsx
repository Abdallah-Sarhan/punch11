import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertCircle, CalendarDays, CheckCircle2, Loader2, Trash2, User } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/review/$imageId")({
  component: ReviewPage,
});

type ScheduleEntry = { date: string; shift_code: string; confidence?: number };
type Employee = { name: string; identifier?: string | null; schedule: ScheduleEntry[] };
type Step = "loading" | "select" | "review" | "confirming" | "done" | "error";

function ReviewPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { imageId } = Route.useParams();

  const [step, setStep] = useState<Step>("loading");
  const [scheduleId, setScheduleId] = useState<string | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [rows, setRows] = useState<ScheduleEntry[]>([]);
  const [offDates, setOffDates] = useState<Record<string, boolean>>({});
  const [newTemplates, setNewTemplates] = useState<Record<string, { start: string; end: string }>>({});
  const [existingMappings, setExistingMappings] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedCount, setConfirmedCount] = useState(0);

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("schedule_images")
        .select("id, schedule_id, analysis_status, raw_ai_result")
        .eq("id", imageId)
        .single();

      if (error || !data || data.analysis_status !== "done" || !data.raw_ai_result) {
        setStep("error");
        setErrorMessage(t("review.notReady"));
        return;
      }

      const result = data.raw_ai_result as { employees?: Employee[] };
      setEmployees(result.employees ?? []);
      setScheduleId(data.schedule_id);
      setStep("select");
    }
    load();
  }, [imageId, t]);

  function selectEmployee(index: number) {
    setSelectedIndex(index);
    setRows(employees[index]?.schedule ?? []);
    setOffDates({});
    setStep("review");
  }

  function toggleOff(date: string) {
    setOffDates((prev) => ({ ...prev, [date]: !prev[date] }));
  }

  function updateShiftCode(index: number, value: string) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, shift_code: value } : row)));
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  const uniqueCodes = useMemo(() => {
    const codes = new Set<string>();
    rows.forEach((row) => {
      if (!offDates[row.date]) codes.add(row.shift_code);
    });
    return Array.from(codes);
  }, [rows, offDates]);

  useEffect(() => {
    async function loadMappings() {
      if (!user || uniqueCodes.length === 0) return;
      const { data } = await supabase
        .from("shift_code_mappings")
        .select("raw_code, shift_template_id")
        .eq("user_id", user.id)
        .in("raw_code", uniqueCodes);

      const map: Record<string, string> = {};
      (data ?? []).forEach((row) => {
        if (row.shift_template_id) map[row.raw_code] = row.shift_template_id;
      });
      setExistingMappings(map);

      const unmapped = uniqueCodes.filter((code) => !map[code]);
      setNewTemplates((prev) => {
        const next = { ...prev };
        unmapped.forEach((code) => {
          if (!next[code]) next[code] = { start: "09:00", end: "17:00" };
        });
        return next;
      });
    }
    loadMappings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uniqueCodes.join(","), user?.id]);

  function updateTemplateTime(code: string, field: "start" | "end", value: string) {
    setNewTemplates((prev) => ({
      ...prev,
      [code]: { start: "09:00", end: "17:00", ...prev[code], [field]: value },
    }));
  }

  async function handleConfirm() {
    if (!user || !scheduleId || selectedIndex === null) return;
    setStep("confirming");
    setErrorMessage(null);

    try {
      const codeToTemplateId: Record<string, string> = { ...existingMappings };

      const unmappedCodes = uniqueCodes.filter((code) => !codeToTemplateId[code]);
      for (const code of unmappedCodes) {
        const times = newTemplates[code] ?? { start: "09:00", end: "17:00" };
        const crossesMidnight = times.end <= times.start;

        const { data: template, error: templateError } = await supabase
          .from("shift_templates")
          .insert({
            user_id: user.id,
            name: code,
            code,
            start_time: times.start,
            end_time: times.end,
            crosses_midnight: crossesMidnight,
            enabled: true,
          })
          .select("id")
          .single();
        if (templateError) throw templateError;

        await supabase.from("shift_code_mappings").insert({
          user_id: user.id,
          raw_code: code,
          shift_template_id: template.id,
        });

        codeToTemplateId[code] = template.id;
      }

      const shiftsToInsert = rows.map((row) => {
        if (offDates[row.date]) {
          return {
            user_id: user.id,
            schedule_id: scheduleId,
            shift_template_id: null,
            shift_date: row.date,
            start_datetime: `${row.date}T00:00:00`,
            end_datetime: `${row.date}T00:00:00`,
            source: "ai",
            confidence: row.confidence ?? null,
            status: "off",
          };
        }

        const templateId = codeToTemplateId[row.shift_code] ?? null;
        const times = newTemplates[row.shift_code] ?? { start: "09:00", end: "17:00" };
        const crossesMidnight = times.end <= times.start;
        const endDate = crossesMidnight
          ? new Date(new Date(row.date).getTime() + 86400000).toISOString().slice(0, 10)
          : row.date;

        return {
          user_id: user.id,
          schedule_id: scheduleId,
          shift_template_id: templateId,
          shift_date: row.date,
          start_datetime: `${row.date}T${times.start}:00`,
          end_datetime: `${endDate}T${times.end}:00`,
          source: "ai",
          confidence: row.confidence ?? null,
          status: "confirmed",
        };
      });

      const { error: insertShiftsError } = await supabase.from("user_shifts").insert(shiftsToInsert);
      if (insertShiftsError) throw insertShiftsError;

      const { error: scheduleUpdateError } = await supabase
        .from("work_schedules")
        .update({ status: "active" })
        .eq("id", scheduleId);
      if (scheduleUpdateError) throw scheduleUpdateError;

      setConfirmedCount(shiftsToInsert.length);
      setStep("done");
      toast.success(t("review.confirmSuccess"));
    } catch (caught) {
      setStep("review");
      const message = caught instanceof Error ? caught.message : t("review.confirmError");
      setErrorMessage(message);
      toast.error(t("review.confirmError"));
    }
  }

  if (step === "loading") {
    return (
      <AppShell title={t("review.title")}>
        <div className="flex flex-col items-center gap-2 py-12">
          <Loader2 className="size-6 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">{t("review.loading")}</p>
        </div>
      </AppShell>
    );
  }

  if (step === "error") {
    return (
      <AppShell title={t("review.title")}>
        <div className="surface-card flex flex-col items-center gap-3 p-8 text-center">
          <AlertCircle className="size-8 text-destructive" />
          <p className="text-sm text-destructive">{errorMessage ?? t("review.notReady")}</p>
          <Button variant="outline" onClick={() => navigate({ to: "/upload" })}>
            {t("review.backToUpload")}
          </Button>
        </div>
      </AppShell>
    );
  }

  if (step === "done") {
    return (
      <AppShell title={t("review.title")}>
        <div className="surface-card flex flex-col items-center gap-3 p-8 text-center">
          <CheckCircle2 className="size-10 text-primary" />
          <h3 className="text-lg font-semibold text-foreground">{t("review.confirmSuccess")}</h3>
          <p className="text-sm text-muted-foreground">
            {t("review.confirmedCount", { count: String(confirmedCount) })}
          </p>
          <Button size="lg" className="mt-2 h-12 w-full" onClick={() => navigate({ to: "/" })}>
            {t("review.goHome")}
          </Button>
        </div>
      </AppShell>
    );
  }

  if (step === "select") {
    return (
      <AppShell title={t("review.selectTitle")} subtitle={t("review.selectBody")}>
        <div className="space-y-3">
          {employees.length === 0 ? (
            <div className="surface-card p-6 text-center text-sm text-muted-foreground">
              {t("review.noEmployees")}
            </div>
          ) : (
            employees.map((employee, index) => (
              <button
                key={`${employee.name}-${index}`}
                type="button"
                onClick={() => selectEmployee(index)}
                className="surface-card flex w-full items-center gap-3 p-4 text-start transition-opacity active:opacity-70"
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <User aria-hidden className="size-5" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">{employee.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("review.shiftCount", { count: String(employee.schedule.length) })}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </AppShell>
    );
  }

  const unmappedCodes = uniqueCodes.filter((code) => !existingMappings[code]);

  return (
    <AppShell title={t("review.reviewTitle")} subtitle={t("review.reviewBody")}>
      <div className="space-y-4">
        <div className="surface-card divide-y divide-border">
          {rows.map((row, index) => (
            <div key={`${row.date}-${index}`} className="flex items-center gap-3 p-3">
              <CalendarDays aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="w-24 shrink-0 text-sm text-foreground">{row.date}</span>
              <Input
                value={row.shift_code}
                onChange={(e) => updateShiftCode(index, e.target.value)}
                disabled={!!offDates[row.date]}
                className="h-9 flex-1"
              />
              <label className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={!!offDates[row.date]}
                  onChange={() => toggleOff(row.date)}
                />
                {t("review.dayOff")}
              </label>
              <button type="button" onClick={() => removeRow(index)} aria-label={t("review.removeRow")}>
                <Trash2 aria-hidden className="size-4 text-destructive" />
              </button>
            </div>
          ))}
        </div>

        {unmappedCodes.length > 0 ? (
          <div className="surface-card space-y-3 p-4">
            <p className="text-sm font-semibold text-foreground">{t("review.mapCodesTitle")}</p>
            <p className="text-xs text-muted-foreground">{t("review.mapCodesBody")}</p>
            {unmappedCodes.map((code) => (
              <div key={code} className="flex items-center gap-2">
                <span className="w-16 shrink-0 rounded-md bg-muted px-2 py-1 text-center text-sm font-semibold">
                  {code}
                </span>
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-muted-foreground">{t("review.startTime")}</label>
                  <Input
                    type="time"
                    value={newTemplates[code]?.start ?? "09:00"}
                    onChange={(e) => updateTemplateTime(code, "start", e.target.value)}
                    className="h-9"
                  />
                </div>
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-muted-foreground">{t("review.endTime")}</label>
                  <Input
                    type="time"
                    value={newTemplates[code]?.end ?? "17:00"}
                    onChange={(e) => updateTemplateTime(code, "end", e.target.value)}
                    className="h-9"
                  />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {errorMessage ? <p role="alert" className="text-sm text-destructive">{errorMessage}</p> : null}

        <Button
          size="lg"
          className="h-12 w-full"
          disabled={step === "confirming" || rows.length === 0}
          onClick={handleConfirm}
        >
          {step === "confirming" ? <Loader2 className="size-4 animate-spin" /> : t("review.confirmButton")}
        </Button>
      </div>
    </AppShell>
  );
}
