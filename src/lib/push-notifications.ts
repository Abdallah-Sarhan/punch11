import { initializeApp, getApps } from "firebase/app";
import { getMessaging, getToken } from "firebase/messaging";

import { supabase } from "@/integrations/supabase/client";

const firebaseConfig = {
  apiKey: "AIzaSyCeZCm2sp1ARJ59CSWKoH4ekT64Afg9PU8",
  authDomain: "punch-remember.firebaseapp.com",
  projectId: "punch-remember",
  storageBucket: "punch-remember.firebasestorage.app",
  messagingSenderId: "801078193637",
  appId: "1:801078193637:web:9539a4ab3619435cdd930c",
};

const VAPID_KEY =
  "BO767JripFu-jHrKb1gZHCd9TBtld3fEmLPFkY5H2rbiNGXOB8lgnBndL3i3-hcd8NVCu1NzO7w4VVzu9roK4Uc";

export async function enablePushNotifications(userId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      return { ok: false, error: "unsupported" };
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, error: "permission_denied" };
    }

    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");

    const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    const messaging = getMessaging(app);

    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      return { ok: false, error: "no_token" };
    }

    const platform = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ? "mobile-web" : "web";

    const { error } = await supabase.from("device_tokens").upsert(
      {
        user_id: userId,
        token,
        platform,
        enabled: true,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "token" },
    );

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "unknown_error" };
  }
}
