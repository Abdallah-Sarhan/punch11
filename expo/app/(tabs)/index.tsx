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
import { clock, longDate, span, useT, weekday } from "@/lib/i18n";
import { shiftLabel, templateLabel } from "@/lib/labels";
import { numeric, readable } from "@/lib/layout";
import {
  MINUTE,
  allShiftsInRange,
  countdownNow,
  dateKey,
  plannedShift,
  punchTimes,
  remindersToday,
} from "@/lib/plan";
import { useApp } from "@/lib/store";
import { tabAction } from "@/lib/tabs";
import { hairline, useThemeColors } from "@/lib/theme";

const tabular = { fontVariant: ["tabular-nums" as const] };

export default function TodayScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const focused = useIsFocused();
  const { t, lang, dir } = useT();
  const { plans, extraPlans, templates, reminders, prefs } = useApp();
  const now = useNow("minute").getTime();

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const shifts = allShiftsInRange(plans, extraPlans, templates, today, 14);
  const next = shifts.find((s) => s.end > now);
  const running = next && next.start <= now ? next : null;
  const left = next ? Math.max(1, Math.round(((running ? next.end : next.start) - now) / MINUTE)) : 0;
  const leftText = t.duration(Math.floor(left / 60), left % 60);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    return d;
  });
  const todayShifts = shifts.filter((s) => dateKey(s.start) === dateKey(today));
  const todayPunches = todayShifts
    .flatMap((shift) => punchTimes(shift).map((punch) => ({ punch, shift })))
    .sort((a, b) => a.punch.at - b.punch.at);
  const todayReminders = remindersToday(reminders, now);
  const countdown = prefs.countdowns ? countdownNow(shifts, now) : null;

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
                  {dateKey(next.start) === dateKey(today) ? "" : ` · ${weekday(next.start, lang)}`}
                </T>
                <T accessibilityRole="header" className="mt-inline text-[34px] font-bold" style={{ color: c.heroForeground, lineHeight: 46 }}>
                  {shiftLabel(next, templates, t.kind)}
                </T>
                <T className="text-[28px] font-semibold" style={[tabular, numeric, { color: c.heroForeground, lineHeight: 38 }]}>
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
                <View className="mt-inset flex-row flex-wrap gap-stack">
                  <Button onPress={() => router.push("/planner")}>
                    {t.planWeek}
                  </Button>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/scan-roster")}
                    className="min-h-[44px] items-center justify-center rounded-control px-4 py-3 active:opacity-75"
                    style={{ backgroundColor: "rgba(255,255,255,0.16)" }}
                  >
                    <T className="font-semibold" style={{ color: c.heroForeground }}>
                      {t.scanRoster}
                    </T>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>

        <View style={{ flexGrow: 1, backgroundColor: c.background, paddingBottom: bottom + 32 }}>
          {/* Keeps the ground under the content when the list bounces past its end. */}
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: -600, height: 600, backgroundColor: c.background }} />

          {countdown ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/punch", params: { at: String(countdown.punch.at), shift: String(countdown.shift.start) } })}
              className="mx-margin mt-inset flex-row items-center gap-item rounded-card p-inset active:opacity-80"
              style={{ backgroundColor: countdown.phase === "overdue" ? c.destructive : c.primaryTint }}
            >
              <SymbolView
                name={{ ios: "timer", android: "timer", web: "timer" }}
                size={24}
                tintColor={countdown.phase === "overdue" ? c.destructiveForeground : c.primary}
              />
              <View className="flex-1">
                <T className="font-semibold" style={{ color: countdown.phase === "overdue" ? c.destructiveForeground : c.foreground }}>
                  {countdown.phase === "overdue" ? t.punchOverdue : t.punchComingUp}
                </T>
                <T className="text-[15px]" style={{ color: countdown.phase === "overdue" ? c.destructiveForeground : c.mutedForeground }}>
                  {t.punch[countdown.punch.id]} · {clock(countdown.punch.at)}
                </T>
              </View>
              <T className="text-[22px] font-bold" style={[tabular, { color: countdown.phase === "overdue" ? c.destructiveForeground : c.primary }]}>
                {countdown.minutes >= 0 ? `${countdown.minutes}:00` : `+${Math.abs(countdown.minutes)}`}
              </T>
            </Pressable>
          ) : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 16, gap: 4 }}>
            {days.map((day, i) => {
              const plan = plans[dateKey(day)];
              const shift = plannedShift(plan, templates, day);
              const template = templates.find((x) => x.id === plan?.templateId);
              const label = template ? templateLabel(template, t.kind) : t.off;
              return (
                <Pressable
                  key={day.toISOString()}
                  onPress={() => router.push({ pathname: "/planner", params: { day: dateKey(day) } })}
                  className="w-[60px] items-center gap-inline active:opacity-60"
                  accessible
                  accessibilityLabel={`${longDate(day.getTime(), lang)}, ${label}`}
                >
                  <T className="text-[13px] text-muted-foreground" style={{ textAlign: "center" }}>
                    {weekday(day.getTime(), lang)}
                  </T>
                  <View className="h-[40px] w-[40px] items-center justify-center rounded-full" style={{ backgroundColor: i === 0 ? c.primary : "transparent" }}>
                    <T className="font-semibold" style={[tabular, { textAlign: "center", color: i === 0 ? c.primaryForeground : c.foreground }]}>
                      {day.getDate()}
                    </T>
                  </View>
                  <T className="text-[13px]" style={{ textAlign: "center", color: shift ? c.primary : c.mutedForeground }}>
                    {plan ? label : t.off}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={readable} className="px-margin">
            <View className="flex-row items-center">
              <T accessibilityRole="header" className="flex-1 text-[22px] font-bold" style={{ lineHeight: 30 }}>
                {t.todayAlerts}
              </T>
              <Pressable accessibilityRole="button" onPress={() => router.push("/planner")} className="min-h-[44px] justify-center active:opacity-60">
                <T className="text-[15px] font-semibold text-primary">{t.planner}</T>
              </Pressable>
            </View>
            {todayPunches.length === 0 && todayReminders.length === 0 ? (
              <T className="mt-item text-[15px] text-muted-foreground">{t.noAlertsToday}</T>
            ) : (
              <View className="mt-stack">
                {todayPunches.map(({ punch, shift }, i) => {
                  const done = punch.at <= now;
                  return (
                    <View key={`${shift.templateId}-${punch.id}-${punch.at}`} className="min-h-[52px] flex-row items-center gap-item" style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}>
                      <SymbolView
                        name={done ? { ios: "checkmark.circle.fill", android: "check_circle", web: "check_circle" } : punch.alert === "alarm" ? { ios: "alarm", android: "alarm", web: "alarm" } : { ios: "bell", android: "notifications", web: "notifications" }}
                        size={22}
                        tintColor={done ? c.mutedForeground : c.primary}
                      />
                      <T className="flex-1" style={{ color: done ? c.mutedForeground : c.foreground }}>
                        {t.punch[punch.id]}
                      </T>
                      <T className="font-semibold" style={[tabular, { color: done ? c.mutedForeground : c.foreground }]}>
                        {clock(punch.at)}
                      </T>
                    </View>
                  );
                })}
                {todayReminders.map(({ reminder, at }) => {
                  const done = at <= now;
                  return (
                    <View key={reminder.id} className="min-h-[52px] flex-row items-center gap-item" style={{ borderTopWidth: todayPunches.length || 0 ? hairline : 0, borderColor: c.border }}>
                      <SymbolView
                        name={done ? { ios: "checkmark.circle.fill", android: "check_circle", web: "check_circle" } : { ios: "list.bullet", android: "checklist", web: "checklist" }}
                        size={22}
                        tintColor={done ? c.mutedForeground : c.primary}
                      />
                      <T className="flex-1" style={{ color: done ? c.mutedForeground : c.foreground }} numberOfLines={1}>
                        {reminder.title}
                      </T>
                      <T className="font-semibold" style={[tabular, { color: done ? c.mutedForeground : c.foreground }]}>
                        {clock(at)}
                      </T>
                    </View>
                  );
                })}
              </View>
            )}

            {shifts.length > 1 ? (
              <>
                <T accessibilityRole="header" className="mt-group text-[22px] font-bold" style={{ lineHeight: 30 }}>
                  {t.upcoming}
                </T>
                <View className="mt-stack">
                  {shifts.filter((s) => s.start !== next?.start).slice(0, 4).map((s, i) => (
                    <View key={`${s.templateId}-${s.start}`} style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}>
                      <ShiftRow shift={s} />
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </View>
        </View>
      </ScrollView>
      <TabActionFab action={tabAction(t.addShift)} />
    </View>
  );
}

