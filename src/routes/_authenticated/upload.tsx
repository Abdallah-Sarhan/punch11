import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertCircle, Camera, CheckCircle2, FileText, ImageIcon, Loader2, RotateCcw, Sparkles, Upload as UploadIcon, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/upload")({
  head: () => ({
    meta: [
      { title: "Upload Schedule — Shiftly" },
      { name: "description", content: "Upload a photo of your work schedule for AI reading." },
      { property: "og:title", content: "Upload Schedule — Shiftly" },
      { property: "og:description", content: "Upload a photo of your work schedule for AI reading." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UploadPage,
});

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif", "application/pdf"];

type Stage = "idle" | "uploading" | "success" | "error";
type AnalysisStage = "idle" | "analyzing" | "done" | "error";

type AnalyzedEmployee = {
  name: string;
  identifier?: string | null;
  schedule: { date: string; shift_code: string; confidence?: number }[];
};

function UploadPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadedImageId, setUploadedImageId] = useState<string | null>(null);

  const [analysisStage, setAnalysisStage] = useState<AnalysisStage>("idle");
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [employees, setEmployees] = useState<AnalyzedEmployee[]>([]);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function resetSelection() {
    setFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setStage("idle");
    setErrorMessage(null);
    setUploadedImageId(null);
    setAnalysisStage("idle");
    setAnalysisError(null);
    setEmployees([]);
  }

  function handleFileSelected(selected: File | undefined) {
    if (!selected) return;

    if (!ACCEPTED_TYPES.includes(selected.type)) {
      setErrorMessage(t("upload.errorType"));
      return;
    }
    if (selected.size > MAX_SIZE_BYTES) {
      setErrorMessage(t("upload.errorSize"));
      return;
    }

    setErrorMessage(null);
    setFile(selected);
    setStage("idle");
    setPreviewUrl(selected.type.startsWith("image/") ? URL.createObjectURL(selected) : null);
  }

  async function handleUpload() {
    if (!file || !user) return;
    setStage("uploading");
    setErrorMessage(null);

    try {
      const { data: existingDraft, error: findError } = await supabase
        .from("work_schedules")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "draft")
        .maybeSingle();
      if (findError) throw findError;

      let scheduleId = existingDraft?.id ?? null;
      if (!scheduleId) {
        const { data: created, error: createError } = await supabase
          .from("work_schedules")
          .insert({ user_id: user.id, status: "draft", source_type: "image" })
          .select("id")
          .single();
        if (createError) throw createError;
        scheduleId = created.id;
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const storagePath = `${user.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("schedule-images")
        .upload(storagePath, file, { cacheControl: "3600", upsert: false });
      if (uploadError) throw uploadError;

      const { data: insertedImage, error: insertError } = await supabase
        .from("schedule_images")
        .insert({
          schedule_id: scheduleId,
          user_id: user.id,
          storage_path: storagePath,
          original_filename: file.name,
        })
        .select("id")
        .single();
      if (insertError) throw insertError;

      setUploadedImageId(insertedImage.id);
      setStage("success");
      toast.success(t("upload.success"));
    } catch (caught) {
      setStage("error");
      const message = caught instanceof Error ? caught.message : t("upload.errorGeneric");
      setErrorMessage(message);
      toast.error(t("upload.errorGeneric"));
    }
  }

  async function handleAnalyze() {
    if (!uploadedImageId) return;
    setAnalysisStage("analyzing");
    setAnalysisError(null);

    let failureMessage: string | null = null;
    try {
      const { data, error } = await supabase.functions.invoke("analyze-schedule", {
        body: { scheduleImageId: uploadedImageId },
      });
      if (error) {
        failureMessage = t("upload.analyzeErrorGeneric");
        const ctx = (error as { context?: unknown }).context;
        if (ctx instanceof Response) {
          try {
            const body = await ctx.clone().json();
            if (body?.error && typeof body.error === "string") failureMessage = body.error;
          } catch {
            // ignore non-JSON body
          }
        }
      } else {
        const result = data?.result ?? { employees: [] };
        setEmployees(Array.isArray(result.employees) ? result.employees : []);
        setAnalysisStage("done");
        return;
      }
    } catch {
      failureMessage = t("upload.analyzeErrorGeneric");
    }
    setAnalysisStage("error");
    setAnalysisError(failureMessage);
    toast.error(t("upload.analyzeErrorGeneric"));
  }

  return (
    <AppShell title={t("upload.title")} subtitle={t("upload.body")}>
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/heic,image/heif,application/pdf"
        className="hidden"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
      />

      {stage === "success" ? (
        <div className="surface-card flex flex-col items-center p-8 text-center">
          <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <UploadIcon aria-hidden className="size-7" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">{t("upload.successTitle")}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("upload.successBody")}</p>

          {analysisStage === "idle" ? (
            <Button size="lg" className="mt-6 h-12 w-full" onClick={handleAnalyze}>
              <Sparkles aria-hidden className="size-4" />
              {t("upload.analyze")}
            </Button>
          ) : null}

          {analysisStage === "analyzing" ? (
            <div className="mt-6 flex w-full flex-col items-center gap-2 rounded-xl bg-muted p-4">
              <Loader2 className="size-6 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">{t("upload.analyzing")}</p>
            </div>
          ) : null}

          {analysisStage === "done" ? (
            <div className="mt-6 w-full rounded-xl bg-accent p-4 text-center">
              <CheckCircle2 aria-hidden className="mx-auto size-6 text-primary" />
              <p className="mt-2 text-sm font-semibold text-foreground">{t("upload.analyzeDone")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {employees.length > 0
                  ? t("upload.analyzeFoundCount", { count: String(employees.length) })
                  : t("upload.analyzeFoundNone")}
              </p>
              {employees.length > 0 && uploadedImageId ? (
                <Button
                  size="lg"
                  className="mt-4 h-11 w-full"
                  onClick={() => navigate({ to: "/review/$imageId", params: { imageId: uploadedImageId } })}
                >
                  {t("upload.continueToReview")}
                </Button>
              ) : null}
            </div>
          ) : null}

          {analysisStage === "error" ? (
            <div className="mt-6 w-full rounded-xl bg-destructive/10 p-4 text-center">
              <AlertCircle aria-hidden className="mx-auto size-6 text-destructive" />
              <p role="alert" className="mt-2 text-sm text-destructive">
                {analysisError ?? t("upload.analyzeErrorGeneric")}
              </p>
              <Button variant="outline" size="lg" className="mt-4 h-12 w-full" onClick={handleAnalyze}>
                {t("upload.analyzeRetry")}
              </Button>
            </div>
          ) : null}

          <Button variant="outline" size="lg" className="mt-3 h-12 w-full" onClick={resetSelection}>
            {t("upload.uploadAnother")}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {!file ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="surface-card flex flex-col items-center gap-2 p-6 text-center transition-opacity active:opacity-70"
              >
                <Camera aria-hidden className="size-7 text-primary" />
                <span className="text-sm font-semibold text-foreground">{t("upload.takePhoto")}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="surface-card flex flex-col items-center gap-2 p-6 text-center transition-opacity active:opacity-70"
              >
                <ImageIcon aria-hidden className="size-7 text-primary" />
                <span className="text-sm font-semibold text-foreground">{t("upload.chooseFile")}</span>
              </button>
            </div>
          ) : (
            <div className="surface-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">{t("upload.preview")}</span>
                {stage !== "uploading" ? (
                  <button type="button" onClick={resetSelection} aria-label={t("upload.remove")} className="text-muted-foreground">
                    <X aria-hidden className="size-5" />
                  </button>
                ) : null}
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-border">
                {previewUrl ? (
                  <img src={previewUrl} alt={file.name} className="max-h-72 w-full object-contain bg-muted" />
                ) : (
                  <div className="flex flex-col items-center gap-2 bg-muted p-8">
                    <FileText aria-hidden className="size-8 text-muted-foreground" />
                    <span className="max-w-full truncate text-xs text-muted-foreground">{file.name}</span>
                  </div>
                )}
              </div>

              {stage === "uploading" ? (
                <div className="mt-4 flex flex-col items-center gap-2 py-2">
                  <Loader2 className="size-6 animate-spin text-primary" />
                  <p className="text-xs text-muted-foreground">{t("upload.uploading")}</p>
                </div>
              ) : (
                <Button size="lg" className="mt-4 h-12 w-full" onClick={handleUpload}>
                  {t("upload.confirm")}
                </Button>
              )}
            </div>
          )}

          {errorMessage ? (
            <div className="flex items-start justify-between gap-3 rounded-xl bg-destructive/10 p-3">
              <p role="alert" className="text-sm text-destructive">{errorMessage}</p>
              {stage === "error" ? (
                <button type="button" onClick={handleUpload} aria-label={t("common.retry")}>
                  <RotateCcw aria-hidden className="size-5 text-destructive" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}
