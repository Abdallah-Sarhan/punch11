import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Moon, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app/app-shell";
import { EmptyState, ErrorState, SectionSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/schedule")({
  head: () => ({
    meta: [
      { title: "My Schedule — Shiftly" },
      { name: "description", content: "Your confirmed shifts in calendar and list views." },
      { property: "og:title", content: "My Schedule — Shiftly" },
      { property: "og:description", content: "Your confirmed shifts in calendar and list views." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SchedulePage,
});

type ShiftRow = {
  id: string;
  shift_date: string;
  start_datetime: string;
  end_datetime: string;
  status: string;
  shift_templates: { name: string; code: string } | null;
};

function formatTime(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatDate(dateStr: string, locale: string) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function SchedulePage() {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const locale = language === "ar" ? "ar" : "en";

  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  async function load() {
    if (!user) return;
    setIsLoading(true);
    setIsError(false);
    const { data, error } = await supabase
      .from("user_shifts")
      .select("id, shift_date, start_datetime, end_datetime, status, shift_templates(name, code)")
      .eq("user_id", user.id)
      .order("shift_date", { ascending: true });

    if (error) {
      setIsError(true);
    } else {
      setShifts((data ?? []) as unknown as ShiftRow[]);
    }
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  return (
    <AppShell title={t("schedule.title")} subtitle={t("schedule.body")}>
      {isLoading ? (
        <SectionSkeleton rows={4} />
      ) : isError ? (
        <ErrorState onRetry={load} />
      ) : shifts.length === 0 ? (
        <EmptyState
          icon={<CalendarDays aria-hidden className="size-7" />}
          title={t("schedule.emptyTitle")}
          body={t("schedule.emptyBody")}
          action={
            <Button asChild size="lg" className="h-14 w-full text-base">
              <Link to="/upload">{t("home.uploadCta")}</Link>
            </Button>
          }
        />
      ) : (
        <div className="surface-card divide-y divide-border">
          {shifts.map((shift) => (
            <Link
              key={shift.id}
              to="/edit-shift/$shiftId"
              params={{ shiftId: shift.id }}
              className="flex items-center gap-3 p-4 active:opacity-70"
            >
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                {shift.status === "off" ? (
                  <Moon aria-hidden className="size-5" />
                ) : (
                  <CalendarDays aria-hidden className="size-5" />
                )}
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">
                  {formatDate(shift.shift_date, locale)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {shift.status === "off"
                    ? t("review.dayOff")
                    : `${shift.shift_templates?.name ?? shift.shift_templates?.code ?? ""} · ${formatTime(
                        shift.start_datetime,
                        locale,
                      )} – ${formatTime(shift.end_datetime, locale)}`}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
      <Button asChild size="lg" className="mt-4 h-14 w-full gap-2">
        <Link to="/add-shift">
          <Plus aria-hidden className="size-5" />
          {t("home.addManual")}
        </Link>
      </Button>
    </AppShell>
  );
}
