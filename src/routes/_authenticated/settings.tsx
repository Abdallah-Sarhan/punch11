import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BellRing, CreditCard, LayoutList, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app/app-shell";
import { LanguageToggle } from "@/components/app/language-toggle";
import { ErrorState, SectionSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { detectTimezone, useAuth, useProfile, useSignOut } from "@/lib/auth";
import { useI18n, type Language } from "@/lib/i18n";
import { timezoneOptions } from "@/lib/timezones";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Shiftly" },
      { name: "description", content: "Update your name, time zone and language preferences." },
      { property: "og:title", content: "Settings — Shiftly" },
      {
        property: "og:description",
        content: "Update your name, time zone and language preferences.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { t, language, setLanguage } = useI18n();
  const { user } = useAuth();
  const signOut = useSignOut();
  const queryClient = useQueryClient();
  const { data: profile, isLoading, isError, refetch } = useProfile();

  const [fullName, setFullName] = useState("");
  const [timezone, setTimezone] = useState(detectTimezone());
  const [lang, setLang] = useState<Language>(language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setTimezone(profile.timezone ?? detectTimezone());
    if (profile.preferred_language === "ar" || profile.preferred_language === "en") {
      setLang(profile.preferred_language);
    }
  }, [profile]);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!fullName.trim()) return setError(t("common.required"));
    if (!user) return;

    setBusy(true);
    try {
      const { error: updateError } = await supabase.from("profiles").upsert({
        id: user.id,
        full_name: fullName.trim(),
        timezone,
        preferred_language: lang,
      });
      if (updateError) throw updateError;
      setLanguage(lang);
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success(t("settings.saved"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("common.errorBody"));
    } finally {
      setBusy(false);
    }
  }

  const placeholders = [
    { icon: CreditCard, title: t("settings.subscription"), body: t("settings.subscriptionBody") },
  ];

  return (
    <AppShell title={t("settings.title")} subtitle={user?.email ?? undefined}>
      <div className="space-y-6">
        <section aria-labelledby="profile-section">
          <h2
            id="profile-section"
            className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t("settings.profile")}
          </h2>

          {isLoading ? (
            <SectionSkeleton rows={2} />
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} />
          ) : (
            <form onSubmit={handleSave} className="surface-card space-y-5 p-5" noValidate>
              <div className="space-y-2">
                <Label htmlFor="fullName">{t("auth.fullName")}</Label>
                <Input
                  id="fullName"
                  className="h-12"
                  value={fullName}
                  autoComplete="name"
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">{t("onboarding.timezone")}</Label>
                <Select value={timezone} onValueChange={setTimezone}>
                  <SelectTrigger id="timezone" className="h-12 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {timezoneOptions(timezone).map((zone) => (
                      <SelectItem key={zone} value={zone}>
                        {zone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>{t("common.language")}</Label>
                <LanguageToggle value={lang} onChange={setLang} />
              </div>

              {error ? (
                <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </p>
              ) : null}

              <Button type="submit" size="lg" className="h-14 w-full text-base" disabled={busy}>
                {busy ? <Loader2 className="size-5 animate-spin" /> : null}
                {busy ? t("common.saving") : t("common.save")}
              </Button>
            </form>
          )}
        </section>

        <section aria-labelledby="more-section">
          <h2
            id="more-section"
            className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t("settings.more")}
          </h2>
          <ul className="space-y-3">
            <li>
              <Link
                to="/shift-templates"
                className="surface-card flex min-h-16 w-full items-center gap-3 p-4 text-start"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                  <LayoutList aria-hidden className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-foreground">{t("settings.templates")}</span>
                  <span className="block text-xs text-muted-foreground">{t("settings.templatesBody")}</span>
                </span>
              </Link>
            </li>
            <li>
              <Link
                to="/notification-settings"
                className="surface-card flex min-h-16 w-full items-center gap-3 p-4 text-start"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                  <BellRing aria-hidden className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-foreground">{t("settings.notifications")}</span>
                  <span className="block text-xs text-muted-foreground">{t("settings.notificationsBody")}</span>
                </span>
              </Link>
            </li>
            {placeholders.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <button
                  type="button"
                  disabled
                  className="surface-card flex min-h-16 w-full items-center gap-3 p-4 text-start opacity-60"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-foreground">{title}</span>
                    <span className="block text-xs text-muted-foreground">{body}</span>
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    {t("common.comingSoon")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="account-section">
          <h2
            id="account-section"
            className="mb-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {t("settings.account")}
          </h2>
          <Button
            variant="outline"
            size="lg"
            className="h-14 w-full justify-start gap-3 text-base text-destructive"
            onClick={() => {
              toast.success(t("auth.loggedOut"));
              void signOut();
            }}
          >
            <LogOut aria-hidden className="size-5" />
            {t("auth.logout")}
          </Button>
        </section>
      </div>
    </AppShell>
  );
}
