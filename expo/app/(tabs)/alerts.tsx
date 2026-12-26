import { Linking, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { SegmentedControl, Stepper, Toggle } from "@/components/native";
import { T } from "@/components/T";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { openToneSettings } from "@/lib/alerts";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { useNotificationPermission } from "@/lib/os/notifications";
import { RULE_ORDER } from "@/lib/reminders";
import { app, useApp, type Lang } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

const onPhone = Platform.OS === "ios" || Platform.OS === "android";

export default function AlertsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { rules } = useApp();
  const permission = useNotificationPermission();
  const line = { borderTopWidth: hairline, borderColor: c.border };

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

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.when}</T>
        <View className="rounded-card bg-card px-inset">
          {RULE_ORDER.map((id, i) => (
            <View key={id} className="py-stack" style={i ? line : undefined}>
              <Toggle
                label={t.rule[id]}
                detail={t.ruleDetail(id, rules[id].offset)}
                value={rules[id].enabled}
                onChange={(enabled) => app.setRule(id, { enabled })}
              />
            </View>
          ))}
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.timing}</T>
        <View className="rounded-card bg-card px-inset">
          <View className="py-item">
            <Stepper label={t.offsetLabel.reminder} value={rules.reminder.offset} min={10} max={120} step={5} format={t.minutes} onChange={(offset) => app.setRule("reminder", { offset })} />
          </View>
          <View className="py-item" style={line}>
            <Stepper label={t.offsetLabel.punchIn} value={rules.punchIn.offset} min={0} max={30} step={5} format={t.minutes} onChange={(offset) => app.setRule("punchIn", { offset })} />
          </View>
          <View className="py-item" style={line}>
            <Stepper label={t.offsetLabel.punchOut} value={rules.punchOut.offset} min={0} max={30} step={5} format={t.minutes} onChange={(offset) => app.setRule("punchOut", { offset })} />
          </View>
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
