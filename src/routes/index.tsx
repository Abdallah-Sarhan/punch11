import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheck, Camera, BellRing } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/components/app/language-toggle";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Shiftly — Snap your schedule, never miss a shift" },
      {
        name: "description",
        content:
          "Shiftly reads a photo of your work schedule, confirms your own shifts, and reminds you to punch in and out on time.",
      },
      { property: "og:title", content: "Shiftly — Snap your schedule, never miss a shift" },
      {
        property: "og:description",
        content:
          "Upload your work schedule photo, confirm your shifts, and get punch-in reminders in Arabic or English.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { t } = useI18n();
  const { user } = useAuth();

  const features = [
    { icon: Camera, label: t("landing.f1") },
    { icon: CalendarCheck, label: t("landing.f2") },
    { icon: BellRing, label: t("landing.f3") },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="gradient-hero flex-1 px-6 pb-14 pt-10 text-primary-foreground">
        <div className="mx-auto flex max-w-md flex-col">
          <div className="flex justify-end">
            <LanguageToggle className="bg-primary-foreground/15" />
          </div>
          <p className="mt-10 text-sm font-semibold uppercase tracking-[0.25em] opacity-80">
            {t("app.name")}
          </p>
          <h1 className="mt-4 text-3xl font-extrabold leading-snug">{t("app.tagline")}</h1>

          <ul className="mt-9 space-y-4">
            {features.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-primary-foreground/15">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="text-base font-medium">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md space-y-3 px-5 py-7">
        {user ? (
          <Button asChild size="lg" className="h-14 w-full text-base">
            <Link to="/dashboard">{t("nav.home")}</Link>
          </Button>
        ) : (
          <>
            <Button asChild size="lg" className="h-14 w-full text-base">
              <Link to="/auth" search={{ mode: "signup" }}>
                {t("landing.getStarted")}
              </Link>
            </Button>
            <Button asChild variant="ghost" size="lg" className="h-12 w-full text-base">
              <Link to="/auth" search={{ mode: "login" }}>
                {t("landing.haveAccount")}
              </Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
