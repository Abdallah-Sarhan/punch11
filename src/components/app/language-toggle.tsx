import { Languages } from "lucide-react";

import { useI18n, type Language } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LanguageToggle({
  value,
  onChange,
  className,
}: {
  value?: Language;
  onChange?: (lang: Language) => void;
  className?: string;
}) {
  const { language, setLanguage, t } = useI18n();
  const active = value ?? language;

  const select = (lang: Language) => {
    if (onChange) onChange(lang);
    else setLanguage(lang);
  };

  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-full bg-secondary p-1",
        className,
      )}
      role="group"
      aria-label={t("common.language")}
    >
      <Languages aria-hidden className="mx-1.5 size-4 text-muted-foreground" />
      {(["ar", "en"] as Language[]).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => select(lang)}
          aria-pressed={active === lang}
          className={cn(
            "min-h-10 min-w-16 rounded-full px-3 text-sm font-semibold transition-colors",
            active === lang
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {lang === "ar" ? t("common.arabic") : t("common.english")}
        </button>
      ))}
    </div>
  );
}
