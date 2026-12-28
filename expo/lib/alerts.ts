import Constants from "expo-constants";
import { Linking, Platform } from "react-native";

import { defineNotifications } from "@/lib/os/notifications";

/** Punch alerts. On Android each kind is a notification channel whose tone the person picks. */
export const PUNCH_KIND = "punch" as const;
export const WAKE_KIND = "wake" as const;
export const REMINDER_KIND = "reminder" as const;

export const alerts = defineNotifications({
  [PUNCH_KIND]: {
    label: "تنبيهات البصمة",
    interruption: "timeSensitive",
    actions: [
      { id: "punched", title: "بصمت" },
      { id: "snooze", title: "ذكّرني بعد 5 دقائق", snoozeMinutes: 5 },
    ],
  },
  [WAKE_KIND]: {
    label: "منبّه الاستيقاظ",
    interruption: "timeSensitive",
    actions: [{ id: "snooze", title: "تأجيل 5 دقائق", snoozeMinutes: 5 }],
  },
  [REMINDER_KIND]: {
    label: "التذكيرات اليومية",
    interruption: "active",
    actions: [{ id: "snooze", title: "تأجيل 5 دقائق", snoozeMinutes: 5 }],
  },
});

/** Opens the phone's own tone picker for punch alerts (Android), or the app's notification settings elsewhere. */
export async function openToneSettings() {
  const pkg = Constants.expoConfig?.android?.package;
  if (Platform.OS === "android" && pkg) {
    try {
      await Linking.sendIntent("android.settings.CHANNEL_NOTIFICATION_SETTINGS", [
        { key: "android.provider.extra.APP_PACKAGE", value: pkg },
        { key: "android.provider.extra.CHANNEL_ID", value: PUNCH_KIND },
      ]);
      return;
    } catch {
      // Falls through to the app's settings page, where the same channel is listed.
    }
  }
  await Linking.openSettings();
}
