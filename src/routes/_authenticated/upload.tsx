import { createFileRoute } from "@tanstack/react-router";
import { Camera } from "lucide-react";

import { AppShell } from "@/components/app/app-shell";
import { ComingSoon } from "@/components/app/states";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/upload")({
  head: () => ({
    meta: [
      { title: "Upload Schedule — Shiftly" },
      { name: "description", content: "Upload a photo of your work schedule for AI reading." },
      { property: "og:title", content: "Upload Schedule — Shiftly" },
      {
        property: "og:description",
        content: "Upload a photo of your work schedule for AI reading.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UploadPage,
});

function UploadPage() {
  const { t } = useI18n();
  return (
    <AppShell title={t("upload.title")}>
      <ComingSoon
        icon={<Camera aria-hidden className="size-7" />}
        title={t("upload.title")}
        body={t("upload.body")}
      />
    </AppShell>
  );
}
