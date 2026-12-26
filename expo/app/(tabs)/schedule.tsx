import { router } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, SwipeList, useNow } from "@/components/native";
import { ShiftRow } from "@/components/ShiftRow";
import { TabActionFab } from "@/components/tab-action";
import { useToast } from "@/components/ui/Toast";
import { longDate, span, useT } from "@/lib/i18n";
import { upcomingShifts, type Shift } from "@/lib/reminders";
import { app, useApp } from "@/lib/store";
import { tabAction } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function ScheduleScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { shifts } = useApp();
  const now = useNow("minute").getTime();
  const upcoming = upcomingShifts(shifts, now);

  const remove = (shift: Shift) => {
    app.removeShift(shift.id);
    toast.show({ message: t.deleted, action: { label: t.undo, onPress: () => app.restoreShifts([shift]) } });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      {upcoming.length === 0 ? (
        <View style={{ flex: 1, paddingTop: insets.top }}>
          <EmptyState title={t.emptyTitle} description={t.emptyBody} action={{ label: t.addShift, onPress: () => router.push("/add-shift") }} />
        </View>
      ) : (
        <SwipeList
          data={upcoming}
          keyExtractor={(s) => s.id}
          renderRow={(s) => <ShiftRow shift={s} />}
          rowLabel={(s) => `${longDate(s.start, lang)}, ${t.kind[s.kind]}, ${span(s.start, s.end)}`}
          onDelete={remove}
          deleteLabel={t.del}
          screenTitle={t.tabs.schedule}
          {...(upcoming.some((s) => s.sample) ? { footer: t.sampleNote } : {})}
        />
      )}
      <TabActionFab action={tabAction(t.addShift)} />
    </View>
  );
}
