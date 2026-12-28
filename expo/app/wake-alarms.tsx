import { View, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, Stepper, Toggle, useNow } from "@/components/native";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { clock, useT, weekday } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { nextWakeUp } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

/** Wake-up alarms: one that follows the shifts, and any fixed times the person adds. */
export default function WakeAlarmsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { wake, plans, templates } = useApp();
  const now = useNow("minute").getTime();
  const line = { borderTopWidth: hairline, borderColor: c.border };
  const next = nextWakeUp(now, plans, templates, wake);

  const addAlarm = () => {
    const at = new Date();
    at.setHours(6, 30, 0, 0);
    app.addAlarm({ hour: at.getHours(), minute: at.getMinutes(), days: [] });
    toast.show({ message: t.saved });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
        <T className="text-[15px] text-muted-foreground">{t.wakeBody}</T>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.nextWakeUp}</T>
        <T className="text-[28px] font-bold" style={{ fontVariant: ["tabular-nums"], lineHeight: 38 }}>
          {next ? `${weekday(next, lang)} ${clock(next)}` : t.noWakeUp}
        </T>

        <View className="mt-group rounded-card bg-card px-inset py-stack">
          <Toggle
            label={t.followMyShifts}
            detail={t.followMyShiftsBody}
            value={wake.followShifts}
            onChange={(followShifts) => app.setWake({ followShifts })}
          />
          {wake.followShifts ? (
            <View className="py-stack" style={line}>
              <Stepper
                label={t.leadTime}
                value={wake.leadMinutes}
                min={15}
                max={180}
                step={15}
                format={t.minutes}
                onChange={(leadMinutes) => app.setWake({ leadMinutes })}
              />
            </View>
          ) : null}
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.customAlarm}</T>
        <View className="rounded-card bg-card px-inset">
          {wake.customs.length === 0 ? <T className="py-stack text-[15px] text-muted-foreground">{t.noWakeUp}</T> : null}
          {wake.customs.map((alarm, i) => {
            const at = new Date();
            at.setHours(alarm.hour, alarm.minute, 0, 0);
            return (
              <View key={alarm.id} className="py-stack" style={i ? line : undefined}>
                <View className="flex-row items-center gap-item">
                  <View className="flex-1">
                    <DateField
                      label={t.everyDay}
                      value={at}
                      mode="time"
                      onChange={(d) => {
                        app.removeAlarm(alarm.id);
                        app.addAlarm({ hour: d.getHours(), minute: d.getMinutes(), days: alarm.days });
                      }}
                    />
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => app.removeAlarm(alarm.id)} className="min-h-[44px] justify-center px-stack active:opacity-60">
                    <T className="text-[15px] font-semibold" style={{ color: c.destructive }}>
                      {t.del}
                    </T>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>

        <Pressable accessibilityRole="button" onPress={addAlarm} className="mt-group min-h-[50px] items-center justify-center rounded-control active:opacity-60" style={{ borderWidth: hairline, borderColor: c.border }}>
          <T className="font-semibold text-primary">+ {t.addAlarm}</T>
        </Pressable>
      </ScrollView>
    </View>
  );
}
