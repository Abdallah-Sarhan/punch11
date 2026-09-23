import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { AuthLayout } from "@/components/app/app-shell";
import { LanguageToggle } from "@/components/app/language-toggle";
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
import { detectTimezone, useAuth } from "@/lib/auth";
import { useI18n, type Language } from "@/lib/i18n";
import { timezoneOptions } from "@/lib/timezones";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Set up your profile — Shiftly" },
      { name: "description", content: "Tell us your name, time zone and language." },
      { property: "og:title", content: "Set up your profile — Shiftly" },
      { property: "og:description", content: "Tell us your name, time zone and language." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Onboarding,
});

function Onboarding() {
  const { t, language, setLanguage } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const detected = detectTimezone();
  const [fullName, setFullName] = useState("");
  const [timezone, setTimezone] = useState(detected);
  const [lang, setLang] = useState<Language>(language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const metaName = (user?.user_metadata?.['full_name'] as string | undefined) ?? "";
    if (metaName) setFullName((current) => current || metaName);
  }, [user]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!fullName.trim()) return setError(t("common.required"));
    if (!user) return;

    setBusy(true);
    try {
      const { error: upsertError } = await supabase.from("profiles").upsert({
        id: user.id,
        full_name: fullName.trim(),
        timezone,
        preferred_language: lang,
      });
      if (upsertError) throw upsertError;
      setLanguage(lang);
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success(t("onboarding.saved"));
      navigate({ to: "/dashboard", replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("common.errorBody"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t("onboarding.title")} body={t("onboarding.body")}>
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="space-y-2">
          <Label htmlFor="fullName">{t("auth.fullName")}</Label>
          <Input
            id="fullName"
            className="h-12"
            autoComplete="name"
            value={fullName}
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
              {timezoneOptions(detected).map((zone) => (
                <SelectItem key={zone} value={zone}>
                  {zone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t("onboarding.detected")}: {detected}
          </p>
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
          {t("onboarding.finish")}
        </Button>
      </form>
    </AuthLayout>
  );
}
