import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { useToast } from "@/components/ui/Toast";
import { success, tick } from "@/lib/haptics";
import { clock, longDate, monthName, span, useT, weekday } from "@/lib/i18n";
import { templateLabel } from "@/lib/labels";
import { numeric, readable } from "@/lib/layout";
import { dateKey, dayFromKey, plannedShift, type ShiftTemplate } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

const startOfWeek = (d: Date): Date => {
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - day.getDay());
  return day;
};

const two = (n: number) => String(n).padStart(2, "0");

/** The week's roster: a shift per day, chosen from the saved shift times. */
export default function PlannerScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { plans, templates } = useApp();
  const params = useLocalSearchParams<{ day?: string }>();
  const [selected, setSelected] = useState<string>(() => (params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) ? params.day : dateKey(new Date())));
  const [week, setWeek] = useState<Date>(() => startOfWeek(params.day ? dayFromKey(params.day) : new Date()));
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(week);
    d.setDate(d.getDate() + i);
    return d;
  });
  const day = dayFromKey(selected);
  const current = plans[selected];
  const template = templates.find((x) => x.id === current?.templateId);
  const shift = plannedShift(current, templates, day);

  const moveWeek = (by: number) => {
    const next = new Date(week);
    next.setDate(next.getDate() + by * 7);
    setWeek(next);
    tick();
    const same = new Date(next);
    same.setDate(same.getDate() - same.getDay() + new Date(selected).getDay());
    setSelected(dateKey(same));
  };

  const assign = (template: ShiftTemplate | null) => {
    app.setPlan(selected, template ? { templateId: template.id } : null);
    success();
    toast.show({ message: t.saved });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
        <View className="flex-row items-center justify-between">
          <Pressable accessibilityRole="button" accessibilityLabel={t.backToShifts} onPress={() => moveWeek(-1)} className="h-[44px] w-[44px] items-center justify-center active:opacity-60">
            <T className="text-[22px] text-primary">{dir === "rtl" ? "›" : "‹"}</T>
          </Pressable>
          <T accessibilityRole="header" className="text-[17px] font-semibold">
            {monthName(week.getTime(), lang)}
          </T>
          <Pressable accessibilityRole="button" onPress={() => moveWeek(1)} className="h-[44px] w-[44px] items-center justify-center active:opacity-60">
            <T className="text-[22px] text-primary">{dir === "rtl" ? "‹" : "›"}</T>
          </Pressable>
        </View>

        <View className="mt-stack flex-row justify-between">
          {days.map((d) => {
            const key = dateKey(d);
            const template = templates.find((x) => x.id === plans[key]?.templateId);
            const isSelected = key === selected;
            const isToday = key === dateKey(new Date());
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${longDate(d.getTime(), lang)}, ${template ? templateLabel(template, t.kind) : t.off}`}
                onPress={() => {
                  tick();
                  setSelected(key);
                }}
                className="flex-1 items-center gap-inline py-2 active:opacity-60"
              >
                <T className="text-[13px] text-muted-foreground" style={{ textAlign: "center" }}>
                  {weekday(d.getTime(), lang)}
                </T>
                <View
                  className="h-[38px] w-[38px] items-center justify-center rounded-full"
                  style={{ backgroundColor: isSelected ? c.primary : isToday ? c.primaryTint : "transparent" }}
                >
                  <T className="font-semibold" style={{ textAlign: "center", color: isSelected ? c.primaryForeground : c.foreground }}>
                    {two(d.getDate())}
                  </T>
                </View>
                <View className="h-[6px] w-[6px] rounded-full" style={{ backgroundColor: template ? c.primary : "transparent" }} />
              </Pressable>
            );
          })}
        </View>

        <View className="mt-group rounded-card bg-card p-inset">
          <T className="text-[13px] text-muted-foreground">{longDate(day.getTime(), lang)}</T>
          <T className="mt-inline text-[22px] font-bold" style={{ lineHeight: 30 }}>
            {template ? templateLabel(template, t.kind) : t.off}
          </T>
          {shift ? (
            <T className="text-[17px] text-muted-foreground" style={[{ fontVariant: ["tabular-nums"] }, numeric]}>
              {span(shift.start, shift.end)}
            </T>
          ) : null}
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.chooseShift}</T>
        <View className="rounded-card bg-card px-inset">
          {templates.map((template, i) => {
            const isSelected = current?.templateId === template.id;
            return (
              <Pressable
                key={template.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                onPress={() => assign(template)}
                className="min-h-[52px] flex-row items-center gap-item active:opacity-60"
                style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}
              >
                <View className="flex-1">
                  <T className="font-semibold" style={{ color: isSelected ? c.primary : c.foreground }}>
                    {templateLabel(template, t.kind)}
                  </T>
                  {template.kind !== "off" && template.kind !== "sleeping" && template.kind !== "leave" ? (
                    <T className="text-[15px] text-muted-foreground" style={[{ fontVariant: ["tabular-nums"] }, numeric]}>
                      {clock(clockOf(template.start))} – {clock(clockOf(template.end))}
                    </T>
                  ) : null}
                </View>
                {isSelected ? <T className="text-[17px] font-semibold text-primary">✓</T> : null}
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              app.setPlan(selected, null);
              success();
              toast.show({ message: t.saved });
            }}
            className="min-h-[52px] flex-row items-center active:opacity-60"
            style={line}
          >
            <T className="flex-1" style={{ color: c.mutedForeground }}>
              {t.clearDay}
            </T>
          </Pressable>
        </View>

        <View className="mt-group gap-stack">
          <GlassButton label={t.scanRoster} onPress={() => router.push("/scan-roster")} prominent fullWidth tint={c.action} />
          <GlassButton label={t.importRoster} onPress={() => router.push("/roster")} fullWidth />
          <GlassButton label={t.shiftTimes} onPress={() => router.push("/shift-times")} fullWidth />
        </View>
      </ScrollView>
    </View>
  );
}

const clockOf = (minutes: number): number => {
  const d = new Date();
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d.getTime();
};
