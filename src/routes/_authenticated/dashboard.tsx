import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarClock, Plus, BellRing, CalendarPlus } from "lucide-react";

import { AppShell } from "@/components/app/app-shell";
import { EmptyState, ErrorState, SectionSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/lib/auth";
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

function Dashboard() {
  const { t } = useI18n();
  const { data: profile, isLoading, isError, refetch } = useProfile();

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
          {isLoading ? (
            <SectionSkeleton rows={1} />
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} />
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

        <section aria-labelledby="quick-actions">
          <h2
            id="quick-actions"
            className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t("home.quickActions")}
          </h2>
          <div className="space-y-3">
            <Button
              variant="outline"
              size="lg"
              disabled
              className="h-14 w-full justify-start gap-3 text-base"
            >
              <CalendarPlus aria-hidden className="size-5" />
              <span className="flex-1 text-start">{t("home.addManual")}</span>
              <span className="text-xs font-semibold text-muted-foreground">
                {t("common.comingSoon")}
              </span>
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
