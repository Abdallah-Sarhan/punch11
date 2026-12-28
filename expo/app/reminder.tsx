import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, Toggle } from "@/components/native";
import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { success } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { dateKey, dayFromKey, type ReminderFrequency, type ReminderPriority } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, radius, useThemeColors } from "@/lib/theme";

const FREQUENCIES: ReminderFrequency[] = ["once", "daily", "every2", "weekly", "monthly"];
const PRIORITIES: ReminderPriority[] = ["important", "normal", "low"];

function Pills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const c = useThemeColors();
  return (
    <View className="flex-row flex-wrap gap-stack">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className="min-h-[44px] justify-center px-inset active:opacity-60"
            style={{
              borderRadius: radius.control,
              backgroundColor: selected ? c.primary : c.muted,
            }}
          >
            <T className="text-[15px] font-semibold" style={{ color: selected ? c.primaryForeground : c.foreground }}>
              {option.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Adding or editing an everyday reminder. */
export default function ReminderScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, dir } = useT();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { reminders } = useApp();
  const existing = reminders.find((r) => r.id === id);
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const [title, setTitle] = useState(existing?.title ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [when, setWhen] = useState(() => {
    const d = new Date();
    d.setHours(existing?.hour ?? 11, existing?.minute ?? 0, 0, 0);
    return d;
  });
  const [frequency, setFrequency] = useState<ReminderFrequency>(existing?.frequency ?? "daily");
  const [day, setDay] = useState(() => (existing?.date ? dayFromKey(existing.date) : new Date()));
  const [priority, setPriority] = useState<ReminderPriority>(existing?.priority ?? "normal");
  const [alarm, setAlarm] = useState(existing?.alarm ?? false);

  const save = () => {
    const value = {
      title: title.trim() || t.reminderWhat,
      note: note.trim(),
      hour: when.getHours(),
      minute: when.getMinutes(),
      frequency,
      date: dateKey(day),
      priority,
      alarm,
      enabled: existing?.enabled ?? true,
    };
    if (existing) app.updateReminder(existing.id, value);
    else app.addReminder(value);
    success();
    router.back();
    toast.show({ message: t.reminderSaved });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
        <T className="mb-stack text-[13px] text-muted-foreground">{t.reminderWhat}</T>
        <Input value={title} onChangeText={setTitle} placeholder={t.reminderWhatHint} accessibilityLabel={t.reminderWhat} />

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.note}</T>
        <Input value={note} onChangeText={setNote} placeholder={t.noteHint} accessibilityLabel={t.note} />

        <View className="mt-group rounded-card bg-card px-inset">
          <View className="py-stack">
            <DateField label={t.time} value={when} onChange={setWhen} mode="time" />
          </View>
          <View className="py-stack" style={line}>
            <DateField label={t.start} value={day} onChange={setDay} />
          </View>
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.frequency}</T>
        <Pills options={FREQUENCIES.map((value) => ({ label: t.freq[value], value }))} value={frequency} onChange={setFrequency} />

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.priority}</T>
        <Pills options={PRIORITIES.map((value) => ({ label: t.priorityName[value], value }))} value={priority} onChange={setPriority} />

        <View className="mt-group rounded-card bg-card px-inset py-stack">
          <Toggle label={t.ringAsAlarm} detail={t.ringAsAlarmBody} value={alarm} onChange={setAlarm} />
        </View>

        {existing ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              app.removeReminder(existing.id);
              router.back();
              toast.show({ message: t.deleted });
            }}
            className="mt-group min-h-[44px] justify-center active:opacity-60"
          >
            <T className="text-[15px] font-semibold" style={{ color: c.destructive }}>
              {t.deleteReminder}
            </T>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 16 }}>
        <View style={readable}>
          <GlassButton label={t.saveReminder} onPress={save} prominent fullWidth tint={c.action} />
        </View>
      </View>
    </View>
  );
}
