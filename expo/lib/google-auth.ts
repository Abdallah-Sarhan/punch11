// Optional Google Sign-In using the project's existing Supabase Auth connection
// (never replaces Supabase with a second auth system).

import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { supabase } from "../integrations/supabase/client";

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

/**
 * Starts optional Google OAuth sign-in through Supabase Auth.
 * On native, opens the system auth session and completes the redirect.
 * On web, redirects back to the current origin.
 */
export async function signInWithGoogle(): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured in this build.");
  }

  const redirectTo =
    Platform.OS === "web"
      ? typeof window !== "undefined"
        ? window.location.origin
        : undefined
      : Linking.createURL("me");

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: Platform.OS !== "web",
    },
  });
  if (error) throw error;

  if (Platform.OS !== "web" && data?.url) {
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo ?? undefined);
    if (result.type === "success" && result.url) {
      const code = Linking.parse(result.url).queryParams?.code;
      if (typeof code === "string" && code.length > 0) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
      }
    }
  }
}
