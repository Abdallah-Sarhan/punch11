import { createFileRoute, Link } from "@tanstack/react-router";
import { BellRing, CalendarClock, CalendarPlus, Moon, Plus, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app/app-shell";
import { EmptyState, ErrorState, SectionSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useProfile } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Home — Shiftly" },
      { name: "description", content: "Your next shift and quick actions at a glance." },
      { property: "og:title", content: "Home — Shiftly" },
      { property: "og:description", content: "Your next shift and quick actions at a glance." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

function greetingKey(hour: number): string {
  if (hour < 12) return "greeting.morning";
  if (hour < 17) return "greeting.afternoon";
  if (hour < 22) return "greeting.evening";
  return "greeting.night";
}

type NextShift = {
  id: string;
  shift_date: string;
  start_datetime: string;
  end_datetime: string;
  status: string;
  shift_templates: { name: string; code: string } | null;
};

type TodayReminder = {
  id: string;
  scheduled_for: string;
  notification_type: string;
  title: string | null;
};

const NOTIF_LABEL_KEYS: Record<string, string> = {
  SHIFT_REMINDER: "notificationSettings.shiftReminder",
  PUNCH_IN: "notificationSettings.punchIn",
  MIDDLE_PUNCH: "notificationSettings.middlePunch",
  PUNCH_OUT: "notificationSettings.punchOut",
};

function formatDateTime(iso: string, locale: string) {
  return new Date(iso).toLocaleString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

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

function localDateInZone(timeZone: string): string {
  try {
    const dtf = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    return dtf.format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function Dashboard() {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const { data: profile, isLoading, isError, refetch } = useProfile();
  const locale = language === "ar" ? "ar" : "en";

  const [nextShift, setNextShift] = useState<NextShift | null | undefined>(undefined);
  const [shiftError, setShiftError] = useState(false);

  const [todayReminders, setTodayReminders] = useState<TodayReminder[] | undefined>(undefined);
  const [colleagues, setColleagues] = useState<string[] | undefined>(undefined);

  async function loadNextShift() {
    if (!user) return;
    setShiftError(false);
    const { data, error } = await supabase
      .from("user_shifts")
      .select("id, shift_date, start_datetime, end_datetime, status, shift_templates(name, code)")
      .eq("user_id", user.id)
      .gte("end_datetime", new Date().toISOString())
      .order("start_datetime", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      setShiftError(true);
    } else {
      setNextShift((data as unknown as NextShift) ?? null);
    }
  }

  async function loadToday() {
    if (!user) return;
    const timezone = profile?.timezone || "UTC";
    const todayStr = localDateInZone(timezone);
    const dayStartUtc = zonedTimeToUtcISOString(todayStr, "00:00", timezone);
    const dayEndUtc = zonedTimeToUtcISOString(addOneDay(todayStr), "00:00", timezone);

    const { data: reminders } = await supabase
      .from("scheduled_notifications")
      .select("id, scheduled_for, notification_type, title")
      .eq("user_id", user.id)
      .gte("scheduled_for", dayStartUtc)
      .lt("scheduled_for", dayEndUtc)
      .order("scheduled_for", { ascending: true });
    setTodayReminders(reminders ?? []);

    const { data: todayShift } = await supabase
      .from("user_shifts")
      .select("id, schedule_id, shift_template_id, status")
      .eq("user_id", user.id)
      .eq("shift_date", todayStr)
      .maybeSingle();

    if (!todayShift || todayShift.status === "off" || !todayShift.shift_template_id || !todayShift.schedule_id) {
      setColleagues([]);
      return;
    }

    const [{ data: template }, { data: scheduleRow }, { data: images }] = await Promise.all([
      supabase.from("shift_templates").select("code").eq("id", todayShift.shift_template_id).single(),
      supabase.from("work_schedules").select("selected_employee_name").eq("id", todayShift.schedule_id).maybeSingle(),
      supabase
        .from("schedule_images")
        .select("raw_ai_result")
        .eq("schedule_id", todayShift.schedule_id)
        .order("uploaded_at", { ascending: false })
        .limit(1),
    ]);

    const myCode = template?.code;
    const myName = scheduleRow?.selected_employee_name;
    const raw = images?.[0]?.raw_ai_result as
      | { employees?: { name: string; schedule: { date: string; shift_code: string }[] }[] }
      | undefined;

    if (!myCode || !raw?.employees) {
      setColleagues([]);
      return;
    }

    const names = new Set<string>();
    raw.employees.forEach((emp) => {
      if (myName && emp.name === myName) return;
      const match = emp.schedule.some((s) => s.date === todayStr && s.shift_code === myCode);
      if (match) names.add(emp.name);
    });
    setColleagues(Array.from(names));
  }

  useEffect(() => {
    loadNextShift();
    loadToday();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, profile?.timezone]);

  const firstName = (profile?.full_name ?? "").trim().split(" ")[0] ?? "";
  const greeting = t(greetingKey(new Date().getHours()));

  return (
    <AppShell
      hero={
        <header className="gradient-hero px-5 pb-10 pt-10 text-primary-foreground">
          <div className="mx-auto max-w-md">
            <p className="text-sm opacity-80">{greeting}</p>
            <h1 className="mt-1 text-2xl font-bold">{firstName || t("app.name")}</h1>
            <p className="mt-2 text-sm opacity-85">{t("home.today")}</p>
          </div>
        </header>
      }
    >
      <div className="-mt-10 space-y-6">
        <section aria-labelledby="next-shift">
          <h2
            id="next-shift"
            className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-primary-foreground"
          >
            {t("home.nextShift")}
          </h2>
          {isLoading || nextShift === undefined ? (
            <SectionSkeleton rows={1} />
          ) : isError || shiftError ? (
            <ErrorState
              onRetry={() => {
                refetch();
                loadNextShift();
              }}
            />
          ) : nextShift ? (
            <div className="surface-card flex items-center gap-4 p-5">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                {nextShift.status === "off" ? (
                  <Moon aria-hidden className="size-6" />
                ) : (
                  <CalendarClock aria-hidden className="size-6" />
                )}
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">
                  {nextShift.status === "off"
                    ? t("review.dayOff")
                    : nextShift.shift_templates?.name ?? nextShift.shift_templates?.code ?? ""}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {nextShift.status === "off"
                    ? formatDateTime(nextShift.start_datetime, locale)
                    : `${formatDateTime(nextShift.start_datetime, locale)} – ${formatTime(nextShift.end_datetime, locale)}`}
                </p>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<CalendarClock aria-hidden className="size-7" />}
              title={t("home.emptyTitle")}
              body={t("home.emptyBody")}
              action={
                <Button asChild size="lg" className="h-14 w-full text-base">
                  <Link to="/upload">{t("home.uploadCta")}</Link>
                </Button>
              }
            />
          )}
        </section>

        <section aria-labelledby="today-reminders">
          <h2
            id="today-reminders"
            className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t("home.todayReminders")}
          </h2>
          {todayReminders === undefined ? (
            <SectionSkeleton rows={2} />
          ) : todayReminders.length === 0 ? (
            <div className="surface-card p-4 text-center text-sm text-muted-foreground">
              {t("home.noRemindersToday")}
            </div>
          ) : (
            <div className="surface-card divide-y divide-border">
              {todayReminders.map((reminder) => (
                <div key={reminder.id} className="flex items-center gap-3 p-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <BellRing aria-hidden className="size-4" />
                  </span>
                  <p className="flex-1 text-sm text-foreground">
                    {t(NOTIF_LABEL_KEYS[reminder.notification_type] ?? "")}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatTime(reminder.scheduled_for, locale)}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="colleagues-today">
          <h2
            id="colleagues-today"
            className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t("home.colleaguesToday")}
          </h2>
          {colleagues === undefined ? (
            <SectionSkeleton rows={1} />
          ) : colleagues.length === 0 ? (
            <div className="surface-card p-4 text-center text-sm text-muted-foreground">
              {t("home.noColleaguesToday")}
            </div>
          ) : (
            <div className="surface-card flex flex-wrap gap-2 p-4">
              {colleagues.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground"
                >
                  <Users aria-hidden className="size-3.5" />
                  {name}
                </span>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="quick-actions">
          <h2
            id="quick-actions"
            className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t("home.quickActions")}
          </h2>
          <div className="space-y-3">
            <Button asChild variant="outline" size="lg" className="h-14 w-full justify-start gap-3 text-base">
              <Link to="/add-shift">
                <CalendarPlus aria-hidden className="size-5" />
                <span className="flex-1 text-start">{t("home.addManual")}</span>
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg" className="h-14 w-full justify-start gap-3 text-base">
              <Link to="/upload">
                <Plus aria-hidden className="size-5" />
                <span className="flex-1 text-start">{t("home.uploadCta")}</span>
              </Link>
            </Button>
          </div>
        </section>

        <section className="surface-card flex items-start gap-3 p-5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <BellRing aria-hidden className="size-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("home.remindersTitle")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("home.remindersBody")}</p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
