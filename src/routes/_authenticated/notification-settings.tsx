import { createFileRoute } from "@tanstack/react-router";
import { BellRing, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app/app-shell";
import { ErrorState, SectionSkeleton } from "@/components/app/states";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { enablePushNotifications } from "@/lib/push-notifications";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/notification-settings")({
  head: () => ({
    meta: [
      { title: "Notification Settings — Shiftly" },
      { name: "description", content: "Choose when you want to be reminded about your shifts." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NotificationSettingsPage,
});

type Rule = {
  id: string;
  name: string;
  notification_type: string;
  offset_minutes: number;
  reference: string;
  enabled: boolean;
};

const LABEL_KEYS: Record<string, string> = {
  SHIFT_REMINDER: "notificationSettings.shiftReminder",
  PUNCH_IN: "notificationSettings.punchIn",
  MIDDLE_PUNCH: "notificationSettings.middlePunch",
  PUNCH_OUT: "notificationSettings.punchOut",
};

function NotificationSettingsPage() {
  const { t } = useI18n();
  const { user } = useAuth();

  const [rules, setRules] = useState<Rule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [pushState, setPushState] = useState<"idle" | "enabling" | "enabled" | "error">("idle");

  async function load() {
    if (!user) return;
    setIsLoading(true);
    setIsError(false);
    const { data, error } = await supabase
      .from("notification_rules")
      .select("id, name, notification_type, offset_minutes, reference, enabled")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) setIsError(true);
    else setRules((data ?? []).map((r) => ({ id: r.id, name: r.name, notification_type: r.notification_type, offset_minutes: r.offset_minutes, reference: r.reference ?? "start", enabled: r.enabled ?? true })));
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function toggleEnabled(rule: Rule) {
    setRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r)));
    const { error } = await supabase
      .from("notification_rules")
      .update({ enabled: !rule.enabled })
      .eq("id", rule.id);
    if (error) {
      toast.error(t("common.errorBody"));
      setRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, enabled: rule.enabled } : r)));
    }
  }

  async function updateOffset(rule: Rule, value: string) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) return;
    setRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, offset_minutes: parsed } : r)));
  }

  async function saveOffset(rule: Rule) {
    setSavingId(rule.id);
    const { error } = await supabase
      .from("notification_rules")
      .update({ offset_minutes: rule.offset_minutes })
      .eq("id", rule.id);
    setSavingId(null);
    if (error) toast.error(t("common.errorBody"));
    else toast.success(t("common.save"));
  }

  async function handleEnablePush() {
    if (!user) return;
    setPushState("enabling");
    const result = await enablePushNotifications(user.id);
    if (result.ok) {
      setPushState("enabled");
      toast.success(t("notificationSettings.pushEnabled"));
    } else {
      setPushState("error");
      toast.error(t("notificationSettings.pushError"));
    }
  }

  return (
    <AppShell title={t("notificationSettings.title")} subtitle={t("notificationSettings.subtitle")}>
      <div className="surface-card mb-4 flex items-center gap-3 p-4">
        <div className="flex-1">
          <p className="text-sm font-semibold text-foreground">{t("notificationSettings.pushTitle")}</p>
          <p className="text-xs text-muted-foreground">{t("notificationSettings.pushBody")}</p>
        </div>
        <Button
          size="sm"
          disabled={pushState === "enabling" || pushState === "enabled"}
          onClick={handleEnablePush}
        >
          {pushState === "enabling"
            ? t("notificationSettings.pushEnabling")
            : pushState === "enabled"
              ? t("notificationSettings.pushEnabled")
              : t("notificationSettings.pushEnable")}
        </Button>
      </div>
      {isLoading ? (
        <SectionSkeleton rows={4} />
      ) : isError ? (
        <ErrorState onRetry={load} />
      ) : (
        <div className="surface-card divide-y divide-border">
          {rules.map((rule) => (
            <div key={rule.id} className="flex items-center gap-3 p-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                <BellRing aria-hidden className="size-5" />
              </span>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">
                  {t(LABEL_KEYS[rule.notification_type] ?? rule.name)}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <Input
                    type="number"
                    value={rule.offset_minutes}
                    disabled={!rule.enabled}
                    onChange={(e) => updateOffset(rule, e.target.value)}
                    onBlur={() => saveOffset(rule)}
                    className="h-8 w-20 text-xs"
                  />
                  <span className="text-xs text-muted-foreground">
                    {t("notificationSettings.minutesFrom")}{" "}
                    {rule.reference === "end" ? t("notificationSettings.shiftEnd") : t("notificationSettings.shiftStart")}
                  </span>
                  {savingId === rule.id ? <Loader2 className="size-3 animate-spin text-muted-foreground" /> : null}
                </div>
              </div>
              <Switch checked={rule.enabled} onCheckedChange={() => toggleEnabled(rule)} />
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
