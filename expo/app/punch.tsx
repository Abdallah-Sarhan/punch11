import { router, useLocalSearchParams } from "expo-router";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LiveTime, useNow } from "@/components/native";
import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { useToast } from "@/components/ui/Toast";
import { success, tick } from "@/lib/haptics";
import { clock, longDate, span, useT } from "@/lib/i18n";
import { shiftLabel } from "@/lib/labels";
import { numeric, readable } from "@/lib/layout";
import { punchTimes, shiftsInRange, type PlannedPunch } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

/** The full-screen punch alarm: the time, the punch, and the three things a person can do about it. */
export default function PunchScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { at: atParam, shift: shiftParam } = useLocalSearchParams<{ at?: string; shift?: string }>();
  const { plans, templates, prefs } = useApp();
  const now = useNow("second").getTime();

  const at = Number(atParam);
  const shiftStart = Number(shiftParam);
  const around = new Date(Number.isFinite(shiftStart) ? shiftStart : now);
  around.setDate(around.getDate() - 1);
  const shifts = shiftsInRange(plans, templates, around, 4);
  const shift = shifts.find((s) => s.start === shiftStart) ?? shifts.find((s) => s.start <= now && s.end > now) ?? null;
  const punches: PlannedPunch[] = shift ? punchTimes(shift) : [];
  const punch = punches.find((p) => p.at === at) ?? punches[0] ?? null;

  const minutesLate = punch ? (now - punch.at) / 60_000 : 0;
  const overdue = minutesLate > 0;

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const punched = () => {
    if (punch && shift) app.logPunch({ punch: punch.id, at: punch.at, templateId: shift.templateId, status: "confirmed" });
    success();
    toast.show({ message: t.punchedConfirm });
    close();
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 24, flexGrow: 1 }]}>
        <T className="text-center text-[15px] text-muted-foreground">{longDate(now, lang)}</T>
        <T className="mt-inline text-center text-[56px] font-bold" style={{ fontVariant: ["tabular-nums"], lineHeight: 64 }}>
          {clock(now)}
        </T>

        <View className="mt-group items-center">
          <View className="flex-row items-center gap-inline rounded-full px-3 py-1" style={{ backgroundColor: overdue ? c.destructive : c.primaryTint }}>
            <T className="text-[13px] font-semibold" style={{ color: overdue ? c.destructiveForeground : c.primary }}>
              {shift ? shiftLabel(shift, templates, t.kind) : t.kind.custom}
            </T>
          </View>
          <T className="mt-stack text-[22px] font-bold">{punch ? t.punch[punch.id] : t.countdowns}</T>
          {!punch && !shift ? <T className="mt-inset text-[15px] text-muted-foreground">{t.emptyTitle}</T> : null}
          {punch ? (
            <T className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {t.punch[punch.id]} · {clock(punch.at)}
            </T>
          ) : null}
          {punch ? (
            overdue ? (
              <T className="mt-inset text-[15px]" style={{ color: c.destructive }}>
                {t.fiveMinutesLate}
              </T>
            ) : (
              <View className="mt-inset items-center">
                <T className="text-[15px] text-muted-foreground">{t.twoMinutesBefore}</T>
                <LiveTime date={new Date(punch.at)} format="timer" size={44} weight="bold" color={c.primary} />
              </View>
            )
          ) : null}
          {punch ? <T className="mt-inset text-center text-[15px] text-muted-foreground">{t.alreadyPunched}</T> : null}
        </View>

        {shift ? (
          <>
            <T className="mt-group text-[13px] text-muted-foreground" style={numeric}>{span(shift.start, shift.end)}</T>
            <View className="mt-stack flex-row gap-stack">
              {punches.map((p) => {
                const active = punch?.at === p.at;
                const done = p.at <= now;
                return (
                  <View
                    key={`${p.id}-${p.at}`}
                    className="flex-1 items-center rounded-control py-2"
                    style={{ backgroundColor: active ? c.primaryTint : c.card, borderWidth: hairline, borderColor: active ? c.primary : c.border }}
                  >
                    <T className="text-[13px]" style={{ color: done ? c.mutedForeground : c.foreground }}>
                      {t.punchShort[p.id]}
                    </T>
                    <T className="text-[15px] font-semibold" style={[{ fontVariant: ["tabular-nums"] }, numeric]}>
                      {clock(p.at)}
                    </T>
                  </View>
                );
              })}
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 16, gap: 12 }}>
        <View style={readable} className="gap-stack">
          {prefs.attendanceUrl ? (
            <GlassButton
              label={`${t.openAttendance} · ${t.attendanceApp}`}
              onPress={() => {
                tick();
                Linking.openURL(prefs.attendanceUrl).catch(() => toast.show({ message: t.denied }));
              }}
              fullWidth
            />
          ) : null}
          <GlassButton label={t.ivePunched} onPress={punched} prominent fullWidth tint={c.action} />
          <View className="flex-row gap-stack">
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                toast.show({ message: t.snoozed });
                close();
              }}
              className="min-h-[50px] flex-1 items-center justify-center rounded-control active:opacity-60"
              style={{ backgroundColor: c.muted }}
            >
              <T className="font-semibold">{t.snooze5}</T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                toast.show({ message: t.stopped });
                close();
              }}
              className="min-h-[50px] flex-1 items-center justify-center rounded-control active:opacity-60"
              style={{ backgroundColor: c.muted }}
            >
              <T className="font-semibold">{t.stop}</T>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}
