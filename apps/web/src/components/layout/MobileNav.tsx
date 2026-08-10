"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import {
  LayoutDashboard,
  Mail,
  Shield,
  Brain,
  Menu,
  MoreHorizontal,
} from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { prefetchRouteData } from "@/components/layout/RoutePrefetcher";

const MOBILE_NAV = [
  { href: "/dashboard", icon: LayoutDashboard, labelKey: "dashboard" as const },
  { href: "/dashboard/emails", icon: Mail, labelKey: "emails" as const },
  { href: "/dashboard/quarantine", icon: Shield, labelKey: "quarantine" as const },
  { href: "/dashboard/mlops", icon: Brain, labelKey: "mlops" as const },
];

const MORE_LINKS = [
  { href: "/dashboard/training", labelKey: "training" as const },
  { href: "/dashboard/rollout", labelKey: "rollout" as const },
  { href: "/dashboard/integrations", labelKey: "integrations" as const },
  { href: "/dashboard/admin", labelKey: "admin" as const },
  { href: "/dashboard/impact", labelKey: "impact" as const },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const [moreOpen, setMoreOpen] = useState(false);
  const queryClient = useQueryClient();

  const warm = (href: string) => prefetchRouteData(queryClient, href);

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-base-elevated/50 bg-base-surface/95 backdrop-blur-xl lg:hidden safe-area-pb">
        <div className="flex items-stretch justify-around px-1 py-1">
          {MOBILE_NAV.map(({ href, icon: Icon, labelKey }) => {
            const active =
              pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                prefetch
                onMouseEnter={() => warm(href)}
                onTouchStart={() => warm(href)}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-medium transition-colors",
                  active ? "text-brass" : "text-text-muted"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5",
                    active && "drop-shadow-[0_0_8px_rgba(201,162,39,0.5)]"
                  )}
                />
                {t(labelKey)}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-medium transition-colors",
              moreOpen || MORE_LINKS.some((l) => pathname.startsWith(l.href))
                ? "text-brass"
                : "text-text-muted"
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
            {t("more")}
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" title="More">
          <nav className="space-y-1 p-3 pb-8">
            {MORE_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onMouseEnter={() => warm(item.href)}
                onTouchStart={() => warm(item.href)}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "block rounded-xl px-4 py-3 text-sm font-medium",
                  pathname.startsWith(item.href)
                    ? "bg-brass/10 text-brass"
                    : "text-text-muted hover:bg-base-elevated"
                )}
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl p-2 text-text-muted hover:bg-base-elevated hover:text-text-primary lg:hidden"
      aria-label="Open menu"
    >
      <Menu className="h-5 w-5" />
    </button>
  );
}
