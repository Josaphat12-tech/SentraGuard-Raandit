"use client";

import { useAuthStore } from "@/lib/store";
import { useRouter } from "@/i18n/navigation";
import { useEffect, useState } from "react";
import { LanternRing } from "@/components/LanternRing";

/**
 * Non-blocking auth gate: show the app immediately when a token/session exists,
 * refresh /me in the background. Only block when there is clearly no session.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user, fetchUser } = useAuthStore();
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    const finish = () => {
      setHasToken(!!localStorage.getItem("access_token"));
      setHydrated(true);
    };
    finish();
    return useAuthStore.persist.onFinishHydration(finish);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    // Background refresh — do not block the shell
    void fetchUser();
  }, [hydrated, fetchUser, router]);

  useEffect(() => {
    if (!hydrated) return;
    if (!hasToken && !isAuthenticated) {
      router.replace("/login");
    }
  }, [hydrated, hasToken, isAuthenticated, router]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base">
        <LanternRing size={48} />
      </div>
    );
  }

  if (!hasToken && !isAuthenticated && !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-base">
        <LanternRing size={64} />
        <p className="text-sm text-text-muted animate-pulse">Redirecting to sign in…</p>
      </div>
    );
  }

  return <>{children}</>;
}
