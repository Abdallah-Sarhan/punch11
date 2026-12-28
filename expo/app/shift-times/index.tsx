import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { clock, useT } from "@/lib/i18n";
import { templateLabel } from "@/lib/labels";
import { numeric, readable } from "@/lib/layout";
import { PUNCH_ORDER, isWorkingKind } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

const clockOf = (minutes: number): number => {
  const d = new Date();
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d.getTime();
};

/** The saved shift times: every shift's hours and punches, editable one shift at a time. */
export default function ShiftTimesScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, dir } = useT();
  const { templates } = useApp();

  const addCustom = () => {
    const id = app.addTemplate({ name: "", kind: "custom", start: 8 * 60, end: 16 * 60 });
    toast.show({ message: t.saved });
    router.push({ pathname: "/shift-times/[id]", params: { id } });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
        <T className="text-[15px] text-muted-foreground">{t.shiftTimesBody}</T>

        <View className="mt-group rounded-card bg-card px-inset">
          {templates.map((template, i) => {
            const working = isWorkingKind(template.kind);
            const punchCount = PUNCH_ORDER.filter((id) => template.punches[id].enabled).length;
            return (
              <Pressable
                key={template.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/shift-times/[id]", params: { id: template.id } })}
                className="min-h-[60px] flex-row items-center gap-item active:opacity-60"
                style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}
              >
                <View className="flex-1">
                  <T className="font-semibold">{templateLabel(template, t.kind)}</T>
                  <T className="text-[15px] text-muted-foreground" style={[{ fontVariant: ["tabular-nums"] }, numeric]}>
                    {working ? `${clock(clockOf(template.start))} – ${clock(clockOf(template.end))} · ${t.punchCount(punchCount)}` : t.off}
                  </T>
                </View>
                <T className="text-[17px] text-muted-foreground">{dir === "rtl" ? "‹" : "›"}</T>
              </Pressable>
            );
          })}
        </View>

        <Pressable accessibilityRole="button" onPress={addCustom} className="mt-group min-h-[50px] items-center justify-center rounded-control active:opacity-60" style={{ borderWidth: hairline, borderColor: c.border }}>
          <T className="font-semibold text-primary">+ {t.addCustomShift}</T>
        </Pressable>
      </ScrollView>
    </View>
  );
}
