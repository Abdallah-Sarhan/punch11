import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { useNow } from "@/components/native";
import { ShiftRow } from "@/components/ShiftRow";
import { T } from "@/components/T";
import { TabActionFab } from "@/components/tab-action";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { clock, longDate, span, useT, weekday } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { MINUTE, addDays, reminderTimes, sameDay, startOfDay, upcomingShifts } from "@/lib/reminders";
import { app, useApp } from "@/lib/store";
import { tabAction } from "@/lib/tabs";
import { hairline, useThemeColors } from "@/lib/theme";

const tabular = { fontVariant: ["tabular-nums" as const] };

export default function TodayScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const focused = useIsFocused();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { shifts, rules } = useApp();
  const now = useNow("minute").getTime();

  const upcoming = upcomingShifts(shifts, now);
  const next = upcoming[0];
  const running = next ? next.start <= now : false;
  const left = next ? Math.max(1, Math.round(((running ? next.end : next.start) - now) / MINUTE)) : 0;
  const leftText = t.duration(Math.floor(left / 60), left % 60);

  const today = startOfDay(now);
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const todayAlerts = shifts
    .flatMap((s) => reminderTimes(s, rules))
    .filter((r) => sameDay(r.at, now))
    .sort((a, b) => a.at - b.at);
  const samples = shifts.filter((s) => s.sample);

  const clearSamples = () => {
    app.clearSamples();
    toast.show({ message: t.samplesCleared, action: { label: t.undo, onPress: () => app.restoreShifts(samples) } });
  };

  // iOS insets the scroll view for the status bar and the tab bar itself.
  const top = Platform.OS === "ios" ? 12 : insets.top + 20;
  const bottom = Platform.OS === "web" ? clearance : Platform.OS === "android" ? 88 : 0;

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.hero }}>
      {focused ? <StatusBar style="light" /> : null}
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: c.hero, paddingTop: top }} className="px-margin pb-group">
          <View style={readable}>
            <T className="text-[15px]" style={{ color: c.heroMuted }}>
              {longDate(now, lang)}
            </T>
            {next ? (
              <>
                <T className="mt-group text-[15px]" style={{ color: c.heroMuted }}>
                  {running ? t.nowShift : t.nextShift}
                  {sameDay(next.start, now) ? "" : ` · ${weekday(next.start, lang)}`}
                </T>
                <T accessibilityRole="header" className="mt-inline text-[34px] font-bold" style={{ color: c.heroForeground, lineHeight: 46 }}>
                  {t.kind[next.kind]}
                </T>
                <T className="text-[28px] font-semibold" style={[tabular, { color: c.heroForeground, lineHeight: 38 }]}>
                  {span(next.start, next.end)}
                </T>
                <T className="mt-stack" style={{ color: c.heroForeground }}>
                  {running ? t.endsIn(leftText) : t.startsIn(leftText)}
                </T>
              </>
            ) : (
              <>
                <T accessibilityRole="header" className="mt-group text-[28px] font-bold" style={{ color: c.heroForeground, lineHeight: 40 }}>
                  {t.noNext}
                </T>
                <T className="mt-stack" style={{ color: c.heroMuted }}>
                  {t.noNextBody}
                </T>
                <Button className="mt-inset self-start" onPress={() => router.push("/add-shift")}>
                  {t.addShift}
                </Button>
              </>
            )}
          </View>
        </View>

        <View style={{ flexGrow: 1, backgroundColor: c.background, paddingBottom: bottom + 32 }}>
          {/* Keeps the ground under the content when the list bounces past its end. */}
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: -600, height: 600, backgroundColor: c.background }} />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 16, gap: 4 }}>
            {days.map((day, i) => {
              const shift = shifts.find((s) => sameDay(s.start, day));
              return (
                <View key={day} className="w-[60px] items-center gap-inline" accessible accessibilityLabel={`${longDate(day, lang)}, ${shift ? t.kind[shift.kind] : t.off}`}>
                  <T className="text-[13px] text-muted-foreground" style={{ textAlign: "center" }}>
                    {weekday(day, lang)}
                  </T>
                  <View className="h-[40px] w-[40px] items-center justify-center rounded-full" style={{ backgroundColor: i === 0 ? c.primary : "transparent" }}>
                    <T className="font-semibold" style={[tabular, { textAlign: "center", color: i === 0 ? c.primaryForeground : c.foreground }]}>
                      {new Date(day).getDate()}
                    </T>
                  </View>
                  <T className="text-[13px]" style={{ textAlign: "center", color: shift ? c.primary : c.mutedForeground }}>
                    {shift ? t.kindShort[shift.kind] : t.off}
                  </T>
                </View>
              );
            })}
          </ScrollView>

          <View style={readable} className="px-margin">
            <T accessibilityRole="header" className="mt-stack text-[22px] font-bold" style={{ lineHeight: 30 }}>
              {t.todayAlerts}
            </T>
            {todayAlerts.length === 0 ? (
              <T className="mt-item text-[15px] text-muted-foreground">{t.noAlertsToday}</T>
            ) : (
              <View className="mt-stack">
                {todayAlerts.map((r, i) => {
                  const done = r.at <= now;
                  return (
                    <View
                      key={`${r.rule}-${r.at}`}
                      className="min-h-[52px] flex-row items-center gap-item"
                      style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}
                    >
                      <SymbolView
                        name={done ? { ios: "checkmark.circle.fill", android: "check_circle", web: "check_circle" } : { ios: "bell", android: "notifications", web: "notifications" }}
                        size={22}
                        tintColor={done ? c.mutedForeground : c.primary}
                      />
                      <T className="flex-1" style={{ color: done ? c.mutedForeground : c.foreground }}>
                        {t.rule[r.rule]}
                      </T>
                      <T className="font-semibold" style={[tabular, { color: done ? c.mutedForeground : c.foreground }]}>
                        {clock(r.at)}
                      </T>
                    </View>
                  );
                })}
              </View>
            )}

            {upcoming.length > 1 ? (
              <>
                <T accessibilityRole="header" className="mt-group text-[22px] font-bold" style={{ lineHeight: 30 }}>
                  {t.upcoming}
                </T>
                <View className="mt-stack">
                  {upcoming.slice(1, 4).map((s, i) => (
                    <View key={s.id} style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}>
                      <ShiftRow shift={s} />
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            {samples.length ? (
              <View className="mt-group flex-row items-center gap-item">
                <T className="flex-1 text-[13px] text-muted-foreground">{t.sampleNote}</T>
                <Pressable accessibilityRole="button" onPress={clearSamples} className="min-h-[44px] justify-center px-stack active:opacity-60">
                  <T className="text-[15px] font-semibold text-primary">{t.clearSamples}</T>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
      <TabActionFab action={tabAction(t.addShift)} />
    </View>
  );
}
