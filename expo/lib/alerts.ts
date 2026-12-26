import Constants from "expo-constants";
import { Linking, Platform } from "react-native";

import { defineNotifications } from "@/lib/os/notifications";

/** The one kind of alert Shiftly sends. On Android its id is the notification channel whose tone the person picks. */
export const ALERT_KIND = "punch" as const;

export const alerts = defineNotifications({
  [ALERT_KIND]: {
    label: "تنبيهات الورديات والبصمة",
    interruption: "timeSensitive",
    actions: [{ id: "snooze", title: "ذكّرني بعد 5 دقائق", snoozeMinutes: 5 }],
  },
});

/** Opens the phone's own tone picker for Shiftly alerts (Android), or the app's notification settings elsewhere. */
export async function openToneSettings() {
  const pkg = Constants.expoConfig?.android?.package;
  if (Platform.OS === "android" && pkg) {
    try {
      await Linking.sendIntent("android.settings.CHANNEL_NOTIFICATION_SETTINGS", [
        { key: "android.provider.extra.APP_PACKAGE", value: pkg },
        { key: "android.provider.extra.CHANNEL_ID", value: ALERT_KIND },
      ]);
      return;
    } catch {
      // Falls through to the app's settings page, where the same channel is listed.
    }
  }
  await Linking.openSettings();
}
