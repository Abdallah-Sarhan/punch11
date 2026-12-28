import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Toggle, useNow } from "@/components/native";
import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { clock, useT, weekday } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { reminderNext } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

/** Everyday reminders: what to be reminded of, when, and how often. */
export default function RemindersScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { t, lang, dir } = useT();
  const { reminders } = useApp();
  const now = useNow("minute").getTime();
  const line = { borderTopWidth: hairline, borderColor: c.border };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
        <T className="text-[15px] text-muted-foreground">{t.remindersBody}</T>

        {reminders.length === 0 ? (
          <T className="mt-group text-[15px] text-muted-foreground">{t.noAlertsToday}</T>
        ) : (
          <View className="mt-group rounded-card bg-card px-inset">
            {reminders.map((reminder, i) => {
              const next = reminderNext(reminder, now);
              return (
                <View key={reminder.id} className="py-stack" style={i ? line : undefined}>
                  <Toggle
                    label={reminder.title}
                    detail={
                      next
                        ? `${t.freq[reminder.frequency]} · ${weekday(next, lang)} ${clock(next)}`
                        : t.freq[reminder.frequency]
                    }
                    value={reminder.enabled}
                    onChange={(enabled) => app.updateReminder(reminder.id, { enabled })}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: "/reminder", params: { id: reminder.id } })}
                    className="min-h-[44px] justify-center active:opacity-60"
                  >
                    <T className="text-[15px] font-semibold text-primary">{t.edit}</T>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        <View className="mt-group">
          <GlassButton label={t.addReminder} onPress={() => router.push("/reminder")} prominent fullWidth tint={c.action} />
        </View>
      </ScrollView>
    </View>
  );
}
