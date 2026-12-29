import { useMemo } from "react";

import { NotificationPrimer } from "@/components/os/NotificationPrimer";
import { PUNCH_KIND, REMINDER_KIND, WAKE_KIND, alerts } from "@/lib/alerts";
import { clock, span, useT } from "@/lib/i18n";
import { shiftLabel } from "@/lib/labels";
import type { Planned } from "@/lib/os/notifications";
import {
  DAY,
  allShiftsInRange,
  dateKey,
  punchTimes,
  reminderNext,
  wakeUpFor,
  type PunchId,
} from "@/lib/plan";
import { app, useApp } from "@/lib/store";

// iOS keeps at most 64 pending notifications per app.
const LIMIT = 60;
const AHEAD = 14;

type Scheduled =
  | Planned<typeof PUNCH_KIND>
  | Planned<typeof WAKE_KIND>
  | Planned<typeof REMINDER_KIND>;

/** Keeps the phone's pending alerts equal to the planner: punches, wake-ups and reminders. Mounted once, in the root layout. */
export function AlertsSync() {
  const { plans, extraPlans, templates, reminders, wake, testAt } = useApp();
  const { t } = useT();

  const list = useMemo(() => {
    const now = Date.now();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const shifts = allShiftsInRange(plans, extraPlans, templates, today, AHEAD);

    const punches: Planned<typeof PUNCH_KIND>[] = shifts.flatMap((shift) =>
      punchTimes(shift)
        .filter((punch) => punch.at > now)
        .map((punch) => ({
          id: `${shift.extra ? "e" : "p"}:${dateKey(shift.start)}:${shift.templateId}:${punch.id}`,
          kind: PUNCH_KIND,
          title: `${t.punch[punch.id]} · ${clock(punch.at)}`,
          body: `${shiftLabel(shift, templates, t.kind)} ${span(shift.start, shift.end)}`,
          at: new Date(punch.at),
          data: { at: punch.at, punch: punch.id, templateId: shift.templateId },
        })),
    );

    const wakes: Planned<typeof WAKE_KIND>[] = Array.from({ length: AHEAD }, (_, i) => {
      const day = new Date(today);
      day.setDate(day.getDate() + i);
      return day;
    }).flatMap((day) => {
      const at = wakeUpFor(day, plans, templates, wake);
      if (at === null || at <= now) return [];
      return [
        {
          id: `w:${dateKey(day)}`,
          kind: WAKE_KIND,
          title: `${t.wakeAlarms} · ${clock(at)}`,
          body: t.followMyShiftsBody,
          at: new Date(at),
        } satisfies Planned<typeof WAKE_KIND>,
      ];
    });

    const remindersPlanned: Planned<typeof REMINDER_KIND>[] = reminders.flatMap((reminder) => {
      const at = reminderNext(reminder, now);
      if (at === null || at > now + AHEAD * DAY) return [];
      return [
        {
          id: `r:${reminder.id}:${at}`,
          kind: REMINDER_KIND,
          title: reminder.title,
          body: reminder.note || undefined,
          at: new Date(at),
        } satisfies Planned<typeof REMINDER_KIND>,
      ];
    });

    const all: Scheduled[] = [...punches, ...wakes, ...remindersPlanned]
      .sort((a, b) => (a.at as Date).getTime() - (b.at as Date).getTime())
      .slice(0, LIMIT);

    if (testAt) all.push({ id: "test", kind: PUNCH_KIND, title: t.testTitle, body: t.testBody, at: new Date(testAt) } as Scheduled);
    return all;
  }, [plans, extraPlans, templates, reminders, wake, testAt, t]);

  alerts.useSchedule(list);

  // "I've punched" from the notification itself, without opening the app.
  alerts.useAction(PUNCH_KIND, ({ action, data }) => {
    if (action !== "punched") return;
    const at = typeof data.at === "number" ? data.at : Number(data.at);
    const punch = typeof data.punch === "string" ? (data.punch as PunchId) : null;
    const templateId = typeof data.templateId === "string" ? data.templateId : "";
    if (!punch || !Number.isFinite(at)) return;
    app.logPunch({ punch, at, templateId, status: "confirmed" });
  });

  const hasShifts = Object.keys(plans).length > 0 || Object.keys(extraPlans).length > 0;
  return <NotificationPrimer when={hasShifts} symbol="bell.badge" title={t.primerTitle} body={t.primerBody} />;
}
