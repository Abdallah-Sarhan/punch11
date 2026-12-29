import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, Toggle } from "@/components/native";
import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { longDate, span, useT } from "@/lib/i18n";
import { templateLabel } from "@/lib/labels";
import { numeric, readable } from "@/lib/layout";
import { dateKey, isWorkingKind, plannedShift, type DayPlan, type ShiftTemplate } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

/** A shift template's hours as the pair of Date objects the time fields take. */
const clockAt = (minutes: number): Date => {
  const d = new Date();
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
};
const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** Adding a shift to a day: pick a saved shift, adjust that day's hours, keep it. */
export default function AddShiftScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { templates, plans } = useApp();
  const [day, setDay] = useState(() => new Date());
  const [picked, setPicked] = useState<ShiftTemplate | null>(() => templates.find((x) => x.id === plans[dateKey(new Date())]?.templateId) ?? templates[0] ?? null);
  const [start, setStart] = useState(() => clockAt(picked?.start ?? 420));
  const [end, setEnd] = useState(() => clockAt(picked?.end ?? 840));
  const [asExtra, setAsExtra] = useState(false);
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const pick = (template: ShiftTemplate) => {
    setPicked(template);
    setStart(clockAt(template.start));
    setEnd(clockAt(template.end));
  };

  const plan: DayPlan | null = picked ? { templateId: picked.id } : null;
  const preview = picked ? plannedShift(plan ?? undefined, templates, day) : null;

  const save = () => {
    if (!picked) return;
    const usesDefaultHours = minutesOf(start) === picked.start && minutesOf(end) === picked.end;
    const nextPlan: DayPlan = usesDefaultHours
      ? { templateId: picked.id }
      : { templateId: picked.id, start: minutesOf(start), end: minutesOf(end) };
    if (asExtra && isWorkingKind(picked.kind)) app.setExtraPlan(day, nextPlan);
    else app.setPlan(day, nextPlan);
    success();
    router.back();
    toast.show({ message: t.saved });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: 32 }]}>
        <T className="mb-stack text-[13px] text-muted-foreground">{t.type}</T>
        <View className="rounded-card bg-card px-inset">
          {templates.map((template, i) => {
            const selected = picked?.id === template.id;
            return (
              <Pressable
                key={template.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => pick(template)}
                className="min-h-[52px] flex-row items-center gap-item active:opacity-60"
                style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}
              >
                <View className="flex-1">
                  <T className="font-semibold" style={{ color: selected ? c.primary : c.foreground }}>
                    {templateLabel(template, t.kind)}
                  </T>
                  <T className="text-[15px] text-muted-foreground" style={[{ fontVariant: ["tabular-nums"] }, numeric]}>
                    {isWorkingKind(template.kind)
                      ? span(clockAt(template.start).getTime(), clockAt(template.end).getTime())
                      : t.off}
                  </T>
                </View>
                {selected ? <T className="text-[17px] font-semibold text-primary">✓</T> : null}
              </Pressable>
            );
          })}
        </View>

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
          {picked && isWorkingKind(picked.kind) ? (
            <View className="py-stack" style={line}>
              <Toggle label={t.secondShift} value={asExtra} onChange={setAsExtra} />
            </View>
          ) : null}
        </View>

        {preview ? (
          <T className="mt-inset text-[15px] text-muted-foreground" style={[{ fontVariant: ["tabular-nums"] }, numeric]}>
            {longDate(preview.start, lang)} · {span(preview.start, preview.end)}
          </T>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 16 }}>
        <View style={readable}>
          <GlassButton label={t.save} onPress={save} prominent fullWidth tint={c.action} />
        </View>
      </View>
    </View>
  );
}
