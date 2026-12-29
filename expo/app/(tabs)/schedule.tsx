import { router } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, SwipeList, useNow } from "@/components/native";
import { ShiftRow } from "@/components/ShiftRow";
import { TabActionFab } from "@/components/tab-action";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { exportCalendarIcs } from "@/lib/export-calendar";
import { longDate, span, useT } from "@/lib/i18n";
import { buildScheduleIcs } from "@/lib/ics";
import { shiftLabel } from "@/lib/labels";
import { allShiftsInRange, dateKey, type PlannedShift } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { tabAction } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function ScheduleScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { plans, extraPlans, templates, profile } = useApp();
  const now = useNow("minute").getTime();

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const upcoming = allShiftsInRange(plans, extraPlans, templates, today, 60).filter((s) => s.end > now);

  const remove = (shift: PlannedShift) => {
    const key = dateKey(shift.start);
    if (shift.extra) {
      const previous = extraPlans[key];
      app.setExtraPlan(key, null);
      toast.show({
        message: t.deleted,
        action: { label: t.undo, onPress: () => app.setExtraPlan(key, previous ?? null) },
      });
      return;
    }
    const previous = plans[key];
    app.setPlan(key, null);
    toast.show({ message: t.deleted, action: { label: t.undo, onPress: () => app.setPlan(key, previous ?? null) } });
  };

  const exportCalendar = async () => {
    if (upcoming.length === 0) {
      toast.show({ message: t.calendarEmpty });
      return;
    }
    const ics = buildScheduleIcs(upcoming, templates, {
      calendarName: "Shiftly",
      kinds: t.kind,
      punchLabels: t.punch,
      extraLabel: t.extraShiftTag,
      location: [profile.hospital, profile.unit].filter(Boolean).join(" · ") || undefined,
    });
    const ok = await exportCalendarIcs(ics, "shiftly-schedule.ics");
    toast.show({ message: ok ? t.calendarExported : t.calendarFailed });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      {upcoming.length === 0 ? (
        <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: 96 }}>
          <EmptyState title={t.noPlan} description={t.noPlanBody} action={{ label: t.planWeek, onPress: () => router.push("/planner") }} />
          <View className="px-margin pb-group">
            <Button variant="tinted" onPress={() => router.push("/scan-roster")}>
              {t.scanRoster}
            </Button>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <View className="px-margin pt-stack" style={{ paddingTop: insets.top + 8 }}>
            <Button variant="tinted" onPress={exportCalendar}>
              {t.addToCalendar}
            </Button>
          </View>
          <SwipeList
            data={upcoming}
            keyExtractor={(s) => `${s.extra ? "extra" : "main"}-${s.templateId}-${s.start}`}
            renderRow={(s) => <ShiftRow shift={s} />}
            rowLabel={(s) =>
              `${longDate(s.start, lang)}, ${shiftLabel(s, templates, t.kind)}${s.extra ? ` (${t.extraShiftTag})` : ""}, ${span(s.start, s.end)}`
            }
            onDelete={remove}
            deleteLabel={t.del}
            screenTitle={t.tabs.schedule}
          />
        </View>
      )}
      <TabActionFab action={tabAction(t.addShift)} />
    </View>
  );
}
