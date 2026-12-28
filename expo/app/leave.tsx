import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, Toggle } from "@/components/native";
import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { longDate, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { dateKey, dayFromKey, leaveBalance, leaveDays, type LeaveType } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, radius, useThemeColors } from "@/lib/theme";

const TYPES: LeaveType[] = ["annual", "sick", "emergency", "other"];

/** Leave: the balances left, the periods taken, and a new period with its return reminders. */
export default function LeaveScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { leaves, leaveAllowance } = useApp();
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const [start, setStart] = useState(() => new Date());
  const [end, setEnd] = useState(() => new Date());
  const [type, setType] = useState<LeaveType>("annual");
  const [before, setBefore] = useState(true);
  const [after, setAfter] = useState(true);

  const days = leaveDays(dateKey(start), dateKey(end));
  const annual = leaves.filter((l) => l.type === "annual");
  const remaining = leaveBalance(leaves, leaveAllowance);

  const save = () => {
    if (days < 1) return;
    app.addLeave({
      type,
      days,
      start: dateKey(start),
      end: dateKey(end),
      status: "planned",
      beforeReminder: before,
      returnReminder: after,
    });
    success();
    toast.show({ message: t.leaveSaved });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
        <T className="text-[15px] text-muted-foreground">{t.leaveBody}</T>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.remainingBalances}</T>
        <View className="rounded-card bg-card px-inset">
          <View className="min-h-[52px] flex-row items-center">
            <T className="flex-1">{t.annualLeave}</T>
            <T className="font-semibold text-primary">{t.leaveDaysLeft(remaining)}</T>
          </View>
          <View className="min-h-[52px] flex-row items-center" style={line}>
            <T className="flex-1">{t.savedTimeOff}</T>
            <T className="font-semibold">{t.leaveDaysLeft(0)}</T>
          </View>
          <View className="min-h-[52px] flex-row items-center" style={line}>
            <T className="flex-1">{t.otherLeave}</T>
            <T className="font-semibold">{t.leaveDaysLeft(leaves.filter((l) => l.type !== "annual").reduce((n, l) => n + l.days, 0))}</T>
          </View>
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.leavePeriods}</T>
        <View className="rounded-card bg-card px-inset">
          {annual.length === 0 ? <T className="py-stack text-[15px] text-muted-foreground">{t.noLeaves}</T> : null}
          {annual.map((leave, i) => (
            <Pressable
              key={leave.id}
              accessibilityRole="button"
              accessibilityHint={t.deleteLeave}
              onPress={() => {
                app.removeLeave(leave.id);
                toast.show({ message: t.deleted });
              }}
              className="min-h-[60px] flex-row items-center gap-item active:opacity-60"
              style={{ borderTopWidth: i ? hairline : 0, borderColor: c.border }}
            >
              <View className="flex-1">
                <T className="font-semibold">
                  {t.leaveTypes[leave.type]} · {t.days(leave.days)}
                </T>
                <T className="text-[15px] text-muted-foreground">
                  {longDate(dayFromKey(leave.start).getTime(), lang)} – {longDate(dayFromKey(leave.end).getTime(), lang)}
                </T>
              </View>
              <T className="text-[13px] text-muted-foreground">{t.leaveStatus[leave.status]}</T>
            </Pressable>
          ))}
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.addLeave}</T>
        <View className="rounded-card bg-card px-inset">
          <View className="py-stack">
            <DateField label={t.start} value={start} onChange={setStart} />
          </View>
          <View className="py-stack" style={line}>
            <DateField label={t.end} value={end} onChange={setEnd} />
          </View>
          <View className="min-h-[52px] flex-row items-center" style={line}>
            <T className="flex-1">{t.numberOfDays}</T>
            <T className="font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
              {days}
            </T>
          </View>
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.leaveType}</T>
        <View className="flex-row flex-wrap gap-stack">
          {TYPES.map((value) => {
            const selected = value === type;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setType(value)}
                className="min-h-[44px] justify-center px-inset active:opacity-60"
                style={{ borderRadius: radius.control, backgroundColor: selected ? c.primary : c.muted }}
              >
                <T className="text-[15px] font-semibold" style={{ color: selected ? c.primaryForeground : c.foreground }}>
                  {t.leaveTypes[value]}
                </T>
              </Pressable>
            );
          })}
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.returnReminders}</T>
        <View className="rounded-card bg-card px-inset py-stack">
          <Toggle label={t.beforeLeave} value={before} onChange={setBefore} />
          <View style={line}>
            <Toggle label={t.returnToWork} value={after} onChange={setAfter} />
          </View>
        </View>

        <View className="mt-group">
          <GlassButton label={t.saveLeave} onPress={save} prominent fullWidth tint={c.action} />
        </View>
      </ScrollView>
    </View>
  );
}
