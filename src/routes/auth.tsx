import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { AuthLayout } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { detectTimezone, useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

type Mode = "login" | "signup";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Log in or sign up — Shiftly" },
      {
        name: "description",
        content: "Access your Shiftly account to manage work shifts and punch reminders.",
      },
      { property: "og:title", content: "Log in or sign up — Shiftly" },
      {
        property: "og:description",
        content: "Access your Shiftly account to manage work shifts and punch reminders.",
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { mode?: Mode; next?: string } => {
    const mode = search['mode'];
    const next = search['next'];
    const out: { mode?: Mode; next?: string } = {};
    if (mode === "signup" || mode === "login") out.mode = mode;
    if (typeof next === "string" && next.startsWith("/") && !next.startsWith("//")) out.next = next;
    return out;
  },
  component: AuthPage,
});

function AuthPage() {
  const { mode: initialMode, next } = Route.useSearch();
  const [mode, setMode] = useState<Mode>(initialMode ?? "login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { t, language } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    if (user.email_confirmed_at) {
      if (next) window.location.assign(next);
      else navigate({ to: "/dashboard", replace: true });
    } else navigate({ to: "/verify-email", search: {}, replace: true });
  }, [user, navigate, next]);

  const signup = mode === "signup";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError(t("auth.emailInvalid"));
    if (password.length < 8) return setError(t("auth.passwordShort"));
    if (signup && password !== confirm) return setError(t("auth.passwordMismatch"));
    if (signup && !fullName.trim()) return setError(t("common.required"));

    setBusy(true);
    try {
      if (signup) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + (next ?? ""),
            data: { full_name: fullName.trim() },
          },
        });
        if (signUpError) throw signUpError;

        if (data.session?.user) {
          await supabase.from("profiles").upsert({
            id: data.session.user.id,
            full_name: fullName.trim(),
            timezone: detectTimezone(),
            preferred_language: language,
          });
        }
        navigate({ to: "/verify-email", search: { email }, replace: true });
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      toast.success(t("auth.welcomeBack"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("common.errorBody"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={signup ? t("auth.createAccount") : t("auth.welcomeBack")}
      body={signup ? t("auth.createAccountBody") : t("auth.welcomeBackBody")}
      footer={
        <button
          type="button"
          className="min-h-11 font-semibold text-primary underline-offset-4 hover:underline"
          onClick={() => {
            setMode(signup ? "login" : "signup");
            setError(null);
          }}
        >
          {signup ? t("auth.hasAccount") : t("auth.noAccount")}
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {signup ? (
          <div className="space-y-2">
            <Label htmlFor="fullName">{t("auth.fullName")}</Label>
            <Input
              id="fullName"
              value={fullName}
              autoComplete="name"
              className="h-12"
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input
            id="email"
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="email"
            className="h-12"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">{t("auth.password")}</Label>
          <Input
            id="password"
            type="password"
            dir="ltr"
            autoComplete={signup ? "new-password" : "current-password"}
            className="h-12"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {signup ? (
          <div className="space-y-2">
            <Label htmlFor="confirm">{t("auth.confirmPassword")}</Label>
            <Input
              id="confirm"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              className="h-12"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="h-14 w-full text-base" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : null}
          {signup ? t("auth.signup") : t("auth.login")}
        </Button>

        {!signup ? (
          <Link
            to="/forgot-password"
            className="block min-h-11 pt-1 text-center text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            {t("auth.forgot")}
          </Link>
        ) : null}
      </form>
    </AuthLayout>
  );
}
