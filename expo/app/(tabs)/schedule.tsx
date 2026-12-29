import { router } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, SwipeList, useNow } from "@/components/native";
import { ShiftRow } from "@/components/ShiftRow";
import { TabActionFab } from "@/components/tab-action";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { longDate, span, useT } from "@/lib/i18n";
import { shiftLabel } from "@/lib/labels";
import { dateKey, shiftsInRange, type PlannedShift } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { tabAction } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function ScheduleScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { plans, templates } = useApp();
  const now = useNow("minute").getTime();

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const upcoming = shiftsInRange(plans, templates, today, 60).filter((s) => s.end > now);

  const remove = (shift: PlannedShift) => {
    const key = dateKey(shift.start);
    const previous = plans[key];
    app.setPlan(key, null);
    toast.show({ message: t.deleted, action: { label: t.undo, onPress: () => app.setPlan(key, previous ?? null) } });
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
        <SwipeList
          data={upcoming}
          keyExtractor={(s) => `${s.templateId}-${s.start}`}
          renderRow={(s) => <ShiftRow shift={s} />}
          rowLabel={(s) => `${longDate(s.start, lang)}, ${shiftLabel(s, templates, t.kind)}, ${span(s.start, s.end)}`}
          onDelete={remove}
          deleteLabel={t.del}
          screenTitle={t.tabs.schedule}
        />
      )}
      <TabActionFab action={tabAction(t.addShift)} />
    </View>
  );
}
