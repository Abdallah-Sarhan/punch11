import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, SegmentedControl } from "@/components/native";
import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { longDate, span, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { PRESETS, shiftBounds, type ShiftKind } from "@/lib/reminders";
import { app } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

const KINDS: ShiftKind[] = ["morning", "evening", "night"];
const at = ([h, m]: [number, number]) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};

export default function AddShiftScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const [kind, setKind] = useState<ShiftKind>("morning");
  const [day, setDay] = useState(() => new Date());
  const [start, setStart] = useState(() => at(PRESETS.morning.start));
  const [end, setEnd] = useState(() => at(PRESETS.morning.end));
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const pickKind = (next: ShiftKind) => {
    setKind(next);
    setStart(at(PRESETS[next].start));
    setEnd(at(PRESETS[next].end));
  };

  const bounds = shiftBounds(day, [start.getHours(), start.getMinutes()], [end.getHours(), end.getMinutes()]);

  const save = () => {
    app.addShift({ kind, ...bounds });
    success();
    router.back();
    toast.show({ message: t.saved });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: 32 }]}>
        <T className="mb-stack text-[13px] text-muted-foreground">{t.type}</T>
        <SegmentedControl<ShiftKind> options={KINDS.map((value) => ({ label: t.kindShort[value], value }))} value={kind} onChange={pickKind} />

        <View className="mt-group rounded-card bg-card px-inset">
          <View className="py-stack">
            <DateField label={t.date} value={day} onChange={setDay} />
          </View>
          <View className="py-stack" style={line}>
            <DateField label={t.start} value={start} onChange={setStart} mode="time" />
          </View>
          <View className="py-stack" style={line}>
            <DateField label={t.end} value={end} onChange={setEnd} mode="time" />
          </View>
        </View>

        <T className="mt-inset text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {longDate(bounds.start, lang)} · {span(bounds.start, bounds.end)}
        </T>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 16 }}>
        <View style={readable}>
          <GlassButton label={t.save} onPress={save} prominent fullWidth tint={c.action} />
        </View>
      </View>
    </View>
  );
}
