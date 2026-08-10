"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Link, usePathname } from "@/i18n/navigation";
import {
  BarChart3, Brain, GraduationCap, LayoutDashboard, Link2,
  LogOut, Mail, Settings, Shield, Users,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { useAuthStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { LanternRing } from "./LanternRing";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { ThreatFeed } from "./layout/ThreatFeed";
import { MobileBottomNav, MobileMenuButton } from "./layout/MobileNav";
import { NavigationProgress } from "./layout/NavigationProgress";
import { RoutePrefetcher, prefetchRouteData } from "./layout/RoutePrefetcher";
import { Sheet, SheetContent } from "./ui/Sheet";
import { Badge } from "./ui/Badge";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const { user, logout, hasPermission } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const queryClient = useQueryClient();

  const NAV_ITEMS = [
    { href: "/dashboard", label: t("dashboard"), icon: LayoutDashboard, permission: null },
    { href: "/dashboard/emails", label: t("emails"), icon: Mail, permission: "emails:read" },
    { href: "/dashboard/quarantine", label: t("quarantine"), icon: Shield, permission: "quarantine:read" },
    { href: "/dashboard/mlops", label: t("mlops"), icon: Brain, permission: "mlops:read" },
    { href: "/dashboard/training", label: t("training"), icon: GraduationCap, permission: "training:read" },
    { href: "/dashboard/rollout", label: t("rollout"), icon: Users, permission: "rollout:read" },
    { href: "/dashboard/integrations", label: t("integrations"), icon: Link2, permission: "integrations:manage" },
    { href: "/dashboard/admin", label: t("admin"), icon: Settings, permission: "organizations:read" },
    { href: "/dashboard/impact", label: t("impact"), icon: BarChart3, permission: null },
  ];

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission) || user?.roles.includes("super_admin")
  );

  const warm = (href: string) => {
    prefetchRouteData(queryClient, href);
  };

  const NavLink = ({ item, onClick }: { item: typeof NAV_ITEMS[0]; onClick?: () => void }) => {
    const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
    const Icon = item.icon;
    return (
      <Link
        href={item.href}
        prefetch
        onClick={onClick}
        onMouseEnter={() => warm(item.href)}
        onFocus={() => warm(item.href)}
        onTouchStart={() => warm(item.href)}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
          active
            ? "bg-brass/10 text-brass shadow-[inset_0_0_0_1px_rgba(201,162,39,0.15)]"
            : "text-text-muted hover:bg-base-elevated hover:text-text-primary"
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        {item.label}
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen bg-base">
      <NavigationProgress />
      <RoutePrefetcher />

      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-base-elevated/40 bg-base-surface/95 backdrop-blur-xl lg:flex">
        <div className="flex items-center gap-3 border-b border-base-elevated/40 p-5">
          <LanternRing size={36} />
          <div>
            <h1 className="font-display text-sm font-bold text-brass">{BRAND.name}</h1>
            <p className="text-[11px] text-text-muted">{BRAND.company}</p>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {visibleNav.map((item) => (
            <NavLink key={item.href} item={item} />
          ))}
        </nav>
        <div className="border-t border-base-elevated/40 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brass/20 text-sm font-bold text-brass">
              {user?.full_name?.charAt(0) ?? "?"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user?.full_name}</p>
              <p className="truncate text-xs text-text-muted">{user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-text-muted hover:bg-base-elevated hover:text-alert"
          >
            <LogOut className="h-3.5 w-3.5" /> {tCommon("signOut")}
          </button>
        </div>
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" title={BRAND.name}>
          <nav className="space-y-0.5 p-3">
            {visibleNav.map((item) => (
              <NavLink key={item.href} item={item} onClick={() => setMobileOpen(false)} />
            ))}
          </nav>
          <div className="border-t border-base-elevated/40 p-4 mt-auto">
            <p className="text-sm font-medium">{user?.full_name}</p>
            <button
              type="button"
              onClick={() => {
                logout();
                setMobileOpen(false);
              }}
              className="mt-2 text-xs text-text-muted hover:text-alert"
            >
              {tCommon("signOut")}
            </button>
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex flex-1 flex-col lg:ms-64">
        <header className="sticky top-0 z-20 border-b border-base-elevated/40 bg-base/80 backdrop-blur-xl">
          <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
            <MobileMenuButton onClick={() => setMobileOpen(true)} />
            <div className="flex items-center gap-2 lg:hidden">
              <LanternRing size={28} />
              <span className="font-display text-sm font-bold text-brass">{BRAND.name}</span>
            </div>
            <div className="min-w-0 flex-1">
              <ThreatFeed />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <LocaleSwitcher />
              {user && (
                <Badge variant="safe" className="hidden sm:inline-flex">
                  {user.safety_score}
                </Badge>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 lg:p-6 lg:pb-6">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
