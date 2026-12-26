import { useMemo } from "react";

import { NotificationPrimer } from "@/components/os/NotificationPrimer";
import { ALERT_KIND, alerts } from "@/lib/alerts";
import { clock, span, useT } from "@/lib/i18n";
import type { Planned } from "@/lib/os/notifications";
import { DAY, reminderTimes } from "@/lib/reminders";
import { useApp } from "@/lib/store";

// iOS keeps at most 64 pending notifications per app.
const LIMIT = 60;

/** Keeps the phone's pending alerts equal to the person's own shifts and alert times. Mounted once, in the root layout. */
export function AlertsSync() {
  const { shifts, rules, testAt } = useApp();
  const { t } = useT();
  const own = useMemo(() => shifts.filter((s) => !s.sample), [shifts]);
  const list = useMemo(() => {
    const now = Date.now();
    const planned: Planned<typeof ALERT_KIND>[] = own
      .filter((s) => s.end > now && s.start < now + 14 * DAY)
      .flatMap((s) =>
        reminderTimes(s, rules).map(({ rule, at }): Planned<typeof ALERT_KIND> => ({
          id: `${s.id}:${rule}`,
          kind: ALERT_KIND,
          title: `${t.rule[rule]} · ${clock(rule === "punchOut" ? s.end : rule === "middle" ? at : s.start)}`,
          body: `${t.kind[s.kind]} ${span(s.start, s.end)}`,
          at: new Date(at),
        })),
      )
      .sort((a, b) => (a.at as Date).getTime() - (b.at as Date).getTime())
      .slice(0, LIMIT);
    if (testAt) planned.push({ id: "test", kind: ALERT_KIND, title: t.testTitle, body: t.testBody, at: new Date(testAt) });
    return planned;
  }, [own, rules, testAt, t]);
  alerts.useSchedule(list);
  return <NotificationPrimer when={own.length > 0} symbol="bell.badge" title={t.primerTitle} body={t.primerBody} />;
}
