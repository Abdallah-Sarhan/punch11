import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { success, tick } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { app, defaultProfile, useApp, type Profile } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

/** Me: who the person is at work, the time zone their duty clock runs in, and what stays on the phone. */
export default function MeScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, dir } = useT();
  const { profile } = useApp();
  const [draft, setDraft] = useState<Profile>(profile);
  const [confirming, setConfirming] = useState(false);
  const line = { borderTopWidth: hairline, borderColor: c.border };

  // The saved profile is the draft until the person changes it, then saves.
  useEffect(() => setDraft(profile), [profile]);

  const labels: Record<keyof Profile, string> = {
    name: t.name,
    role: t.roleLabel,
    hospital: t.hospital,
    unit: t.unit,
    rosterName: t.rosterName,
    staffNumber: t.staffNumber,
    country: t.country,
    timeZone: t.timeZone,
  };
  const field = (key: keyof Profile) => ({
    value: draft[key],
    onChangeText: (text: string) => setDraft((current) => ({ ...current, [key]: text })),
    accessibilityLabel: labels[key],
  });

  const save = () => {
    success();
    app.setProfile(draft);
    toast.show({ message: t.profileSaved });
  };

  const usePhoneZone = () => {
    tick();
    setDraft((current) => ({ ...current, timeZone: defaultProfile().timeZone }));
  };

  const erase = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    success();
    app.erase();
    setConfirming(false);
    toast.show({ message: t.erased });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}
      >
        <T className="text-[15px] text-muted-foreground">{t.meBody}</T>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.profileSection}</T>
        <View className="gap-item rounded-card bg-card p-inset">
          <Input placeholder={t.name} {...field("name")} />
          <Input placeholder={t.rolePlaceholder} {...field("role")} />
          <Input placeholder={t.hospital} {...field("hospital")} />
          <Input placeholder={t.unit} {...field("unit")} />
          <Input placeholder={t.rosterName} {...field("rosterName")} />
          <T className="text-[13px] text-muted-foreground">{t.rosterNameHint}</T>
          <Input placeholder={t.staffNumber} {...field("staffNumber")} keyboardType="numbers-and-punctuation" />
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.workSection}</T>
        <View className="gap-item rounded-card bg-card p-inset">
          <Input placeholder={t.country} {...field("country")} />
          <Input
            placeholder={t.timeZone}
            autoCapitalize="none"
            {...field("timeZone")}
          />
          <T className="text-[13px] text-muted-foreground">{t.timeZoneHint}</T>
          <Pressable accessibilityRole="button" onPress={usePhoneZone} className="min-h-[44px] justify-center active:opacity-60">
            <T className="text-[15px] font-semibold text-primary">{t.usePhoneTimeZone}</T>
          </Pressable>
        </View>

        <View className="mt-group">
          <GlassButton label={t.saveProfile} onPress={save} prominent fullWidth tint={c.action} />
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.privacySection}</T>
        <View className="rounded-card bg-card p-inset">
          <T className="text-[15px] text-muted-foreground">{t.privacyBody}</T>
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.permissionsSection}</T>
        <View className="rounded-card bg-card px-inset">
          {[
            [t.permissionNotifications, t.permissionNotificationsWhy],
            [t.permissionAlarms, t.permissionAlarmsWhy],
            [t.permissionCamera, t.permissionCameraWhy],
            [t.permissionPhotos, t.permissionPhotosWhy],
          ].map(([label, why], i) => (
            <View key={label} className="py-stack" style={i ? line : undefined}>
              <T className="font-semibold">{label}</T>
              <T className="text-[15px] text-muted-foreground">{why}</T>
            </View>
          ))}
          <T className="py-stack text-[13px] text-muted-foreground" style={line}>
            {t.permissionsChange}
          </T>
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.backup}</T>
        <View className="gap-item rounded-card bg-card p-inset">
          <T className="text-[15px] text-muted-foreground">{t.backupBody}</T>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/backup")}
            className="min-h-[44px] justify-center active:opacity-60"
          >
            <T className="text-[15px] font-semibold text-primary">{t.backup}</T>
          </Pressable>
        </View>

        <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.eraseData}</T>
        <View className="gap-item rounded-card bg-card p-inset">
          <T className="text-[15px] text-muted-foreground">{confirming ? t.eraseDesc : t.eraseBody}</T>
          <Pressable
            accessibilityRole="button"
            onPress={erase}
            className="min-h-[44px] justify-center active:opacity-60"
          >
            <T className="text-[15px] font-semibold" style={{ color: c.destructive }}>
              {confirming ? t.del : t.eraseData}
            </T>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
