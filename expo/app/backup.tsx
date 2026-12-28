import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { T } from "@/components/T";
import { GlassButton } from "@/components/ui/GlassButton";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { success, tick } from "@/lib/haptics";
import { useT } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { backupText, readBackup } from "@/lib/backup";
import { app, useApp } from "@/lib/store";
import { hairline, useThemeColors } from "@/lib/theme";

/** Backup: everything the phone saved as text, and putting it back. */
export default function BackupScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, dir } = useT();
  const state = useApp();
  const [pasted, setPasted] = useState("");
  const [confirming, setConfirming] = useState(false);
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const text = backupText({ ...state });
  const counts = [
    [t.backupDays, Object.keys(state.plans).length],
    [t.backupShifts, state.templates.length],
    [t.backupReminders, state.reminders.length],
    [t.backupLeaves, state.leaves.length],
  ] as const;

  const restore = () => {
    const result = readBackup(pasted);
    if (!result.ok) {
      tick();
      const message =
        result.reason === "empty"
          ? t.backupEmpty
          : result.reason === "json"
            ? t.backupBadJson
            : result.reason === "app"
              ? t.backupBadApp
              : result.reason === "version"
                ? t.backupBadVersion
                : t.backupBadShape;
      toast.show({ message });
      return;
    }
    if (!confirming) {
      setConfirming(true);
      return;
    }
    success();
    app.restore(result.data);
    setPasted("");
    setConfirming(false);
    toast.show({ message: t.backupRestored });
  };

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}
      >
        <T className="text-[15px] text-muted-foreground">{t.backupBody}</T>

        <View className="mt-group rounded-card bg-card px-inset">
          <View className="py-stack">
            <T className="text-[13px] font-semibold uppercase text-muted-foreground">{t.backupSummary}</T>
            {counts.map(([label, value], i) => (
              <View key={label} className="flex-row items-center justify-between py-2" style={i ? line : undefined}>
                <T className="text-[15px] text-foreground">{label}</T>
                <T className="text-[15px] font-semibold text-foreground" style={{ direction: "ltr" }}>
                  {String(value)}
                </T>
              </View>
            ))}
          </View>
        </View>

        <View className="mt-group rounded-card bg-card px-inset">
          <View className="py-stack">
            <T className="text-[13px] font-semibold uppercase text-muted-foreground">{t.backupCopy}</T>
            <Input
              className="mt-2 min-h-[120px] text-[12px]"
              multiline
              editable={false}
              value={text}
              style={{ direction: "ltr", textAlign: "left" }}
            />
          </View>
        </View>

        <View className="mt-group rounded-card bg-card px-inset">
          <View className="py-stack">
            <T className="text-[13px] font-semibold uppercase text-muted-foreground">{t.backupPaste}</T>
            <Input
              className="mt-2 min-h-[120px] text-[12px]"
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              value={pasted}
              onChangeText={(value) => {
                setPasted(value);
                if (confirming) setConfirming(false);
              }}
              placeholder="{ }"
              style={{ direction: "ltr", textAlign: "left" }}
            />
            <View className="mt-3">
              <GlassButton
                label={confirming ? t.backupRestoreConfirm : t.backupRestore}
                onPress={restore}
                prominent
                fullWidth
                tint={c.action}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
