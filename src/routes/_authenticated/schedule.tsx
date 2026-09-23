import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays } from "lucide-react";

import { AppShell } from "@/components/app/app-shell";
import { ComingSoon } from "@/components/app/states";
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

function SchedulePage() {
  const { t } = useI18n();
  return (
    <AppShell title={t("schedule.title")}>
      <ComingSoon
        icon={<CalendarDays aria-hidden className="size-7" />}
        title={t("schedule.title")}
        body={t("schedule.body")}
      />
    </AppShell>
  );
}
