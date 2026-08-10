"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { Globe } from "lucide-react";

export function LocaleSwitcher() {
  const t = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();

  const switchLocale = (next: Locale) => {
    router.replace(pathname, { locale: next });
  };

  return (
    <div className="flex items-center gap-2">
      <Globe className="h-4 w-4 text-text-muted" aria-hidden />
      <label htmlFor="locale-select" className="sr-only">
        {t("language")}
      </label>
      <select
        id="locale-select"
        value={locale}
        onChange={(e) => switchLocale(e.target.value as Locale)}
        className="rounded-lg border border-base-elevated bg-base-surface px-2 py-1 text-xs focus:border-brass focus:outline-none focus:ring-1 focus:ring-brass"
      >
        {routing.locales.map((loc) => (
          <option key={loc} value={loc}>
            {loc === "en" ? t("english") : t("arabic")}
          </option>
        ))}
      </select>
    </div>
  );
}
