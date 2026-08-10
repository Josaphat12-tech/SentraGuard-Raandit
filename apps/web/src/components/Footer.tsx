"use client";

import { useTranslations } from "next-intl";
import { BRAND } from "@/lib/brand";

export function Footer() {
  const t = useTranslations("footer");

  return (
    <footer className="border-t border-base-elevated/50 bg-base-surface py-12">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-brass">{BRAND.name}</h3>
            <p className="mt-2 text-sm text-text-muted">{BRAND.tagline}</p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-text-primary">{t("deployment")}</h4>
            <p className="mt-2 text-sm text-text-muted">
              {BRAND.company} — {BRAND.location}
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-text-primary">{t("credits")}</h4>
            <p className="mt-2 text-sm text-text-muted">
              {t("developedBy")}{" "}
              <span className="text-brass">{BRAND.developerName}</span>
              <br />
              Reg. No. {BRAND.developerRegNo}
            </p>
          </div>
        </div>
        <div className="mt-8 border-t border-base-elevated/30 pt-8 text-center text-xs text-text-muted">
          © {new Date().getFullYear()} {BRAND.name}. {t("rights")}
        </div>
      </div>
    </footer>
  );
}
