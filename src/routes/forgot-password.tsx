import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";

import { AuthLayout } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset your password — Shiftly" },
      { name: "description", content: "Request a password reset link for your Shiftly account." },
      { property: "og:title", content: "Reset your password — Shiftly" },
      {
        property: "og:description",
        content: "Request a password reset link for your Shiftly account.",
      },
    ],
  }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError(t("auth.emailInvalid"));

    setBusy(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) throw resetError;
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("common.errorBody"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={t("forgot.title")}
      body={t("forgot.body")}
      footer={
        <Link to="/auth" search={{}} className="font-semibold text-primary hover:underline">
          {t("forgot.back")}
        </Link>
      }
    >
      {sent ? (
        <div className="flex flex-col items-center py-4 text-center">
          <MailCheck aria-hidden className="size-10 text-success" />
          <p className="mt-4 text-sm text-muted-foreground">{t("forgot.sent")}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
          {error ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="h-14 w-full text-base" disabled={busy}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : null}
            {t("forgot.send")}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
