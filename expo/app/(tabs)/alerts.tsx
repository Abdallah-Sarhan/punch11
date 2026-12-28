import { router } from "expo-router";
import { Linking, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { SegmentedControl, Toggle } from "@/components/native";
import { T } from "@/components/T";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { openToneSettings } from "@/lib/alerts";
import { clock, weekday, useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { useNotificationPermission } from "@/lib/os/notifications";
import { PUNCH_ORDER, nextWakeUp } from "@/lib/plan";
import { app, useApp, type Lang } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

const onPhone = Platform.OS === "ios" || Platform.OS === "android";

function Row({ label, detail, onPress, last }: { label: string; detail?: string; onPress?: () => void; last?: boolean }) {
  const c = useThemeColors();
  const { dir } = useT();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[56px] flex-row items-center gap-item active:opacity-60"
      style={{ borderTopWidth: last ? 0 : hairline, borderColor: c.border }}
    >
      <View className="flex-1">
        <T>{label}</T>
        {detail ? <T className="text-[15px] text-muted-foreground">{detail}</T> : null}
      </View>
      {onPress ? <T className="text-[17px] text-muted-foreground">{dir === "rtl" ? "‹" : "›"}</T> : null}
    </Pressable>
  );
}

export default function AlertsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { templates, prefs, reminders, wake, plans, profile } = useApp();
  const permission = useNotificationPermission();

  const test = async () => {
    const allowed = permission.allowed || (await permission.ask());
    if (!allowed) {
      toast.show({ message: t.denied, action: { label: t.settings, onPress: permission.openSettings } });
      return;
    }
    app.requestTest(5);
    toast.show({ message: t.testSent });
  };

  const top = Platform.OS === "ios" ? 12 : insets.top + 20;
  const bottom = Platform.OS === "web" ? clearance : 0;
  const punches = templates.reduce((n, template) => n + PUNCH_ORDER.filter((id) => template.punches[id].enabled).length, 0);
  const next = nextWakeUp(Date.now(), plans, templates, wake);

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { paddingTop: top, paddingHorizontal: 20, paddingBottom: bottom + 32 }]}
      >
        <T accessibilityRole="header" className="text-[34px] font-bold" style={{ lineHeight: 46 }}>
          {t.tabs.alerts}
        </T>

        {onPhone && permission.state === "denied" ? (
          <View className="mt-inset gap-stack rounded-card bg-card p-inset">
            <T className="text-[15px]">{t.denied}</T>
            <Button variant="tinted" onPress={permission.openSettings}>
              {t.openSettings}
            </Button>
          </View>
        ) : null}

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.alertsSetup}</T>
        <View className="rounded-card bg-card px-inset">
          <Row label={t.shiftAttendanceSetup} detail={t.punchCount(punches)} onPress={() => router.push("/shift-times")} />
          <Row label={t.wakeAlarms} detail={next ? `${weekday(next, lang)} ${clock(next)}` : t.noWakeUp} onPress={() => router.push("/wake-alarms")} />
          <View className="min-h-[56px] justify-center">
            <Toggle
              label={t.countdowns}
              detail={t.countdownsBody}
              value={prefs.countdowns}
              onChange={(countdowns) => app.setPref({ countdowns })}
            />
          </View>
          <Row label={t.reminders} detail={t.punchCount(reminders.length)} onPress={() => router.push("/reminders")} />
          <Row label={t.history} onPress={() => router.push("/history")} />
          <Row label={t.myLeave} onPress={() => router.push("/leave")} last />
        </View>

        <View className="mt-group rounded-card bg-card px-inset">
          <Row
            label={t.me}
            detail={profile.name || profile.role || undefined}
            onPress={() => router.push("/me")}
            last
          />
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.attendanceApp}</T>
        <View className="gap-item rounded-card bg-card p-inset">
          <T className="text-[15px] text-muted-foreground">{t.attendanceBody}</T>
          <Input
            defaultValue={prefs.attendanceUrl}
            placeholder="https://"
            autoCapitalize="none"
            keyboardType="url"
            accessibilityLabel={t.attendanceApp}
            onEndEditing={(event) => app.setPref({ attendanceUrl: event.nativeEvent.text.trim() })}
          />
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.tone}</T>
        <View className="gap-item rounded-card bg-card p-inset">
          <T className="text-[15px] text-muted-foreground">
            {Platform.OS === "android" ? t.toneAndroid : Platform.OS === "ios" ? t.toneIos : t.toneWeb}
          </T>
          {Platform.OS === "android" ? <Button onPress={openToneSettings}>{t.pickTone}</Button> : null}
          {Platform.OS === "ios" ? (
            <Button variant="tinted" onPress={() => Linking.openSettings()}>
              {t.openSettings}
            </Button>
          ) : null}
          {onPhone ? (
            <Button variant="tinted" onPress={test}>
              {t.testAlert}
            </Button>
          ) : null}
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.language}</T>
        <SegmentedControl<Lang>
          options={[
            { label: "العربية", value: "ar" },
            { label: "English", value: "en" },
          ]}
          value={lang}
          onChange={app.setLang}
        />
      </ScrollView>
    </View>
  );
}
