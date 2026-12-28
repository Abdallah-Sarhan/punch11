import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl, useNow } from "@/components/native";
import { T } from "@/components/T";
import { clock, longDate, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { MINUTE, punchTimes, shiftsInRange, type PunchStatus } from "@/lib/plan";
import { useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

type Filter = "all" | PunchStatus;

/** The punches of the last 30 days: confirmed, or missed once five minutes have gone by. */
export default function HistoryScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { t, lang, dir } = useT();
  const { plans, templates, history } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const now = useNow("minute").getTime();
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const events = useMemo(() => {
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - 30);
    return shiftsInRange(plans, templates, from, 31)
      .flatMap((shift) =>
        punchTimes(shift).flatMap((punch) => {
          const logged = history.find((e) => e.punch === punch.id && e.at === punch.at);
          const status: PunchStatus | null = logged ? "confirmed" : punch.at < now - 5 * MINUTE ? "missed" : null;
          return status ? [{ ...punch, templateId: shift.templateId, status }] : [];
        }),
      )
      .sort((a, b) => b.at - a.at);
  }, [plans, templates, history, now]);

  const shown = filter === "all" ? events : events.filter((e) => e.status === filter);
  const confirmed = events.filter((e) => e.status === "confirmed").length;

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
        <T className="text-[15px] text-muted-foreground">{t.historyBody}</T>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.last30Days}</T>
        <T className="text-[22px] font-bold" style={{ lineHeight: 30 }}>
          {t.markedOf(confirmed)}
        </T>

        <View className="mt-inset">
          <SegmentedControl<Filter>
            options={[
              { label: t.filterAll, value: "all" },
              { label: t.filterDone, value: "confirmed" },
              { label: t.filterMissed, value: "missed" },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </View>

        {shown.length === 0 ? (
          <T className="mt-group text-[15px] text-muted-foreground">{t.noHistory}</T>
        ) : (
          <View className="mt-group rounded-card bg-card px-inset">
            {shown.map((event, i) => (
              <View key={`${event.id}-${event.at}`} className="min-h-[56px] flex-row items-center gap-item" style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}>
                <View className="flex-1">
                  <T className="font-semibold">{t.punch[event.id]}</T>
                  <T className="text-[15px] text-muted-foreground">
                    {longDate(event.at, lang)} · {clock(event.at)}
                  </T>
                </View>
                <View className="rounded-full px-2 py-1" style={{ backgroundColor: event.status === "confirmed" ? c.primaryTint : c.muted }}>
                  <T className="text-[13px] font-semibold" style={{ color: event.status === "confirmed" ? c.primary : c.mutedForeground }}>
                    {event.status === "confirmed" ? t.statusConfirmed : t.statusMissed}
                  </T>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
