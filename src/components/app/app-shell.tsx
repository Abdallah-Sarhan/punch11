import { Link } from "@tanstack/react-router";
import { CalendarDays, Home, Settings, Upload } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n } from "@/lib/i18n";

const TABS = [
  { to: "/dashboard", icon: Home, label: "nav.home" },
  { to: "/schedule", icon: CalendarDays, label: "nav.schedule" },
  { to: "/upload", icon: Upload, label: "nav.upload" },
  { to: "/settings", icon: Settings, label: "nav.settings" },
] as const;

export function BottomNav() {
  const { t } = useI18n();

  return (
    <nav
      aria-label={t("nav.home")}
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pt-1 backdrop-blur"
      style={{ boxShadow: "var(--shadow-float)" }}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {TABS.map(({ to, icon: Icon, label }) => (
          <li key={to} className="flex-1">
            <Link
              to={to}
              className="group flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-muted-foreground transition-colors data-[status=active]:text-primary"
              activeProps={{ "aria-current": "page" }}
            >
              <Icon aria-hidden className="size-6" />
              <span className="text-[11px] font-semibold leading-none">{t(label)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppShell({
  title,
  subtitle,
  children,
  hero,
}: {
  title?: string | undefined;
  subtitle?: string | undefined;
  children: ReactNode;
  hero?: ReactNode | undefined;
}) {
  return (
    <div className="min-h-screen bg-background pb-28">
      {hero ?? (
        <header className="px-5 pb-2 pt-8">
          <div className="mx-auto max-w-md">
            {title ? <h1 className="text-2xl font-bold text-foreground">{title}</h1> : null}
            {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
          </div>
        </header>
      )}
      <main className="mx-auto max-w-md px-5 py-5">{children}</main>
      <BottomNav />
    </div>
  );
}

export function AuthLayout({
  title,
  body,
  children,
  footer,
}: {
  title: string;
  body?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="gradient-hero px-6 pb-12 pt-12 text-primary-foreground">
        <div className="mx-auto max-w-md">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] opacity-80">
            {t("app.name")}
          </p>
          <h1 className="mt-3 text-2xl font-bold">{title}</h1>
          {body ? <p className="mt-2 text-sm opacity-90">{body}</p> : null}
        </div>
      </div>
      <div className="mx-auto -mt-8 w-full max-w-md flex-1 px-5 pb-10">
        <div className="surface-card p-6">{children}</div>
        {footer ? <div className="mt-5 text-center text-sm">{footer}</div> : null}
      </div>
    </div>
  );
}
