import { createFileRoute } from "@tanstack/react-router";
import { LayoutList, Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app/app-shell";
import { EmptyState, ErrorState, SectionSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/shift-templates")({
  head: () => ({
    meta: [
      { title: "Shift Templates — Shiftly" },
      { name: "description", content: "Manage the shift types used to read your schedules." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ShiftTemplatesPage,
});

type Template = {
  id: string;
  name: string;
  code: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean | null;
  enabled: boolean | null;
};

function ShiftTemplatesPage() {
  const { t } = useI18n();
  const { user } = useAuth();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("17:00");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    if (!user) return;
    setIsLoading(true);
    setIsError(false);
    const { data, error } = await supabase
      .from("shift_templates")
      .select("id, name, code, start_time, end_time, crosses_midnight, enabled")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) setIsError(true);
    else setTemplates(data ?? []);
    setIsLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function toggleEnabled(template: Template) {
    const { error } = await supabase
      .from("shift_templates")
      .update({ enabled: !template.enabled })
      .eq("id", template.id);
    if (error) {
      toast.error(t("common.errorBody"));
      return;
    }
    setTemplates((prev) =>
      prev.map((item) => (item.id === template.id ? { ...item, enabled: !item.enabled } : item)),
    );
  }

  async function handleAdd() {
    if (!user || !name.trim() || !code.trim()) return;
    setSaving(true);
    try {
      const crossesMidnight = end <= start;
      const { data, error } = await supabase
        .from("shift_templates")
        .insert({
          user_id: user.id,
          name: name.trim(),
          code: code.trim(),
          start_time: start,
          end_time: end,
          crosses_midnight: crossesMidnight,
          enabled: true,
        })
        .select("id, name, code, start_time, end_time, crosses_midnight, enabled")
        .single();
      if (error) throw error;

      setTemplates((prev) => [...prev, data]);
      setName("");
      setCode("");
      setStart("09:00");
      setEnd("17:00");
      setShowForm(false);
      toast.success(t("shiftTemplates.addSuccess"));
    } catch {
      toast.error(t("common.errorBody"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      const [mappingUse, shiftUse] = await Promise.all([
        supabase.from("shift_code_mappings").select("id").eq("shift_template_id", deleteTarget.id).limit(1),
        supabase.from("user_shifts").select("id").eq("shift_template_id", deleteTarget.id).limit(1),
      ]);
      if ((mappingUse.data?.length ?? 0) > 0 || (shiftUse.data?.length ?? 0) > 0) {
        toast.error(t("shiftTemplates.deleteInUse"));
        return;
      }
      const { error } = await supabase.from("shift_templates").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      setTemplates((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success(t("shiftTemplates.deleteSuccess"));
    } catch {
      toast.error(t("common.errorBody"));
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  return (
    <AppShell title={t("shiftTemplates.title")} subtitle={t("shiftTemplates.subtitle")}>
      <div className="space-y-4">
        {isLoading ? (
          <SectionSkeleton rows={3} />
        ) : isError ? (
          <ErrorState onRetry={load} />
        ) : templates.length === 0 && !showForm ? (
          <EmptyState
            icon={<LayoutList aria-hidden className="size-7" />}
            title={t("shiftTemplates.empty")}
            body={t("shiftTemplates.subtitle")}
          />
        ) : (
          <div className="surface-card divide-y divide-border">
            {templates.map((template) => (
              <div key={template.id} className="flex items-center gap-3 p-4">
                <span className="w-14 shrink-0 rounded-md bg-muted px-2 py-1 text-center text-sm font-semibold">
                  {template.code}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">{template.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {template.start_time.slice(0, 5)} – {template.end_time.slice(0, 5)}
                    {template.crosses_midnight ? ` · ${t("shiftTemplates.crossesMidnight")}` : ""}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 text-muted-foreground hover:text-destructive"
                  aria-label={t("shiftTemplates.delete")}
                  onClick={() => setDeleteTarget(template)}
                >
                  <Trash2 aria-hidden className="size-4" />
                </Button>
                <Switch checked={template.enabled ?? false} onCheckedChange={() => toggleEnabled(template)} />
              </div>
            ))}
          </div>
        )}

        {showForm ? (
          <div className="surface-card space-y-4 p-5">
            <div className="space-y-2">
              <Label htmlFor="tplName">{t("shiftTemplates.name")}</Label>
              <Input id="tplName" className="h-11" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tplCode">{t("shiftTemplates.code")}</Label>
              <Input id="tplCode" className="h-11" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <div className="flex gap-3">
              <div className="flex-1 space-y-2">
                <Label htmlFor="tplStart">{t("review.startTime")}</Label>
                <Input id="tplStart" type="time" className="h-11" value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div className="flex-1 space-y-2">
                <Label htmlFor="tplEnd">{t("review.endTime")}</Label>
                <Input id="tplEnd" type="time" className="h-11" value={end} onChange={(e) => setEnd(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="h-12 flex-1" onClick={() => setShowForm(false)}>
                {t("shiftTemplates.cancel")}
              </Button>
              <Button className="h-12 flex-1" disabled={saving} onClick={handleAdd}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : t("common.save")}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" size="lg" className="h-14 w-full gap-2" onClick={() => setShowForm(true)}>
            <Plus aria-hidden className="size-5" />
            {t("shiftTemplates.addNew")}
          </Button>
        )}

        <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("shiftTemplates.deleteTitle")}</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteTarget ? `${deleteTarget.name} · ${deleteTarget.code}` : ""} —{" "}
                {t("shiftTemplates.deleteBody")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("shiftTemplates.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={(event) => {
                  event.preventDefault();
                  handleDelete();
                }}
              >
                {deleting ? <Loader2 className="size-4 animate-spin" /> : t("shiftTemplates.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AppShell>
  );
}
