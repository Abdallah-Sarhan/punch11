import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";

import { AuthLayout } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useSignOut } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/verify-email")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Confirm your email — Shiftly" },
      { name: "description", content: "Confirm your email address to activate your Shiftly account." },
      { property: "og:title", content: "Confirm your email — Shiftly" },
      {
        property: "og:description",
        content: "Confirm your email address to activate your Shiftly account.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { email?: string } => {
    const email = search['email'];
    return typeof email === "string" ? { email } : {};
  },
  component: VerifyEmail,
});

function VerifyEmail() {
  const { t } = useI18n();
  const { email: searchEmail } = Route.useSearch();
  const { user } = useAuth();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const [busy, setBusy] = useState(false);

  const email = user?.email ?? searchEmail ?? "";

  async function resend() {
    if (!email) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      toast.success(t("verify.resent"));
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t("common.errorBody"));
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    setBusy(true);
    try {
      const { data } = await supabase.auth.getUser();
      if (data.user?.email_confirmed_at) navigate({ to: "/dashboard", replace: true });
      else toast.info(t("verify.notYet"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={t("verify.title")}
      footer={
        <button
          type="button"
          onClick={signOut}
          className="min-h-11 font-semibold text-muted-foreground hover:text-foreground"
        >
          {t("auth.logout")}
        </button>
      }
    >
      <div className="flex flex-col items-center text-center">
        <MailCheck aria-hidden className="size-12 text-primary" />
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {t("verify.body", { email: email || "—" })}
        </p>
        <div className="mt-6 w-full space-y-3">
          <Button size="lg" className="h-14 w-full text-base" onClick={check} disabled={busy}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : null}
            {t("verify.check")}
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="h-12 w-full text-base"
            onClick={resend}
            disabled={busy || !email}
          >
            {t("verify.resend")}
          </Button>
          <Button asChild variant="ghost" size="lg" className="h-11 w-full">
            <Link to="/auth" search={{}}>{t("forgot.back")}</Link>
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}
