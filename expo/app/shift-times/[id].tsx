import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, SegmentedControl, Toggle } from "@/components/native";
import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { clock, useT } from "@/lib/i18n";
import { templateLabel } from "@/lib/labels";
import { readable } from "@/lib/layout";
import { PUNCH_ORDER, isWorkingKind, type PunchAlert, type PunchId } from "@/lib/plan";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

const ALERTS: PunchAlert[] = ["alarm", "notification", "none"];

const toDate = (minutes: number): Date => {
  const d = new Date();
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
};
const toMinutes = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** One saved shift: its name, hours and what each punch does. Changes apply to every week. */
export default function ShiftTimeEditor() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, dir } = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { templates } = useApp();
  const template = templates.find((x) => x.id === id);
  const line = { borderTopWidth: hairline, borderColor: c.border };

  if (!template) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, padding: 20 }}>
        <T className="text-muted-foreground">{t.notFound}</T>
      </View>
    );
  }

  const working = isWorkingKind(template.kind);
  const shiftLength = toMinutes(toDate(template.end)) - toMinutes(toDate(template.start));
  const punchTime = (punch: PunchId): number => {
    const start = toMinutes(toDate(template.start));
    const length = shiftLength <= 0 ? shiftLength + 24 * 60 : shiftLength;
    if (punch === "punchIn") return start;
    if (punch === "middle") return start + Math.round(length / 2);
    if (punch === "punchOut") return start + length;
    return start + length + 30;
  };
  const shown = (minutes: number) => {
    const d = new Date();
    d.setHours(Math.floor((minutes % (24 * 60)) / 60), minutes % 60, 0, 0);
    return clock(d.getTime());
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}>
        <T className="text-[22px] font-bold" style={{ lineHeight: 30 }}>
          {templateLabel(template, t.kind)}
        </T>

        {!template.builtin ? (
          <>
            <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.name}</T>
            <Input
              defaultValue={template.name ?? ""}
              placeholder={t.customShiftNameHint}
              onChangeText={(name) => app.setTemplateName(template.id, name)}
              accessibilityLabel={t.customShiftName}
            />
          </>
        ) : null}

        {working ? (
          <>
            <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.shiftHours}</T>
            <View className="rounded-card bg-card px-inset">
              <View className="py-stack">
                <DateField
                  label={t.start}
                  value={toDate(template.start)}
                  onChange={(d) => app.setTemplateHours(template.id, toMinutes(d), template.end)}
                  mode="time"
                />
              </View>
              <View className="py-stack" style={line}>
                <DateField
                  label={t.end}
                  value={toDate(template.end)}
                  onChange={(d) => app.setTemplateHours(template.id, template.start, toMinutes(d))}
                  mode="time"
                />
              </View>
            </View>

            <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.punchesTitle}</T>
            <View className="rounded-card bg-card px-inset">
              {PUNCH_ORDER.map((punch, i) => (
                <View key={punch} className="py-stack" style={i ? line : undefined}>
                  <Toggle
                    label={t.punch[punch]}
                    detail={`${shown(punchTime(punch))} · ${t.alert[template.punches[punch].alert]}`}
                    value={template.punches[punch].enabled}
                    onChange={(enabled) => app.setPunch(template.id, punch, { enabled })}
                  />
                  {template.punches[punch].enabled ? (
                    <View className="mt-stack">
                      <T className="mb-inline text-[13px] text-muted-foreground">{t.alertMode}</T>
                      <SegmentedControl<PunchAlert>
                        options={ALERTS.map((value) => ({ label: t.alert[value], value }))}
                        value={template.punches[punch].alert}
                        onChange={(alert) => app.setPunch(template.id, punch, { alert })}
                      />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </>
        ) : (
          <T className="mt-inset text-[15px] text-muted-foreground">{t.clearDay}</T>
        )}

        <View className="mt-group gap-stack">
          <GlassButton
            label={t.resetToDefault}
            onPress={() => {
              app.resetTemplate(template.id);
              toast.show({ message: t.saved });
            }}
            fullWidth
          />
          {!template.builtin ? (
            <GlassButton
              label={t.del}
              onPress={() => {
                app.removeTemplate(template.id);
                router.back();
                toast.show({ message: t.deleted });
              }}
              fullWidth
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
