"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api";

const ROUTES = [
  "/dashboard",
  "/dashboard/emails",
  "/dashboard/quarantine",
  "/dashboard/mlops",
  "/dashboard/training",
  "/dashboard/rollout",
  "/dashboard/integrations",
  "/dashboard/admin",
  "/dashboard/impact",
] as const;

/** Prefetch route JS + warm common API caches so nav clicks are near-instant. */
export function RoutePrefetcher() {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    const idle =
      typeof window !== "undefined" && "requestIdleCallback" in window
        ? window.requestIdleCallback
        : (cb: () => void) => window.setTimeout(cb, 400);

    const id = idle(() => {
      for (const href of ROUTES) {
        try {
          router.prefetch(href);
        } catch {
          /* ignore */
        }
      }

      void queryClient.prefetchQuery({ queryKey: ["impact"], queryFn: () => api.getImpactMetrics() });
      void queryClient.prefetchQuery({ queryKey: ["emails"], queryFn: () => api.getEmails() });
      void queryClient.prefetchQuery({
        queryKey: ["emails", "quarantined"],
        queryFn: () => api.getEmails("quarantined"),
      });
      void queryClient.prefetchQuery({
        queryKey: ["training-modules"],
        queryFn: () => api.getTrainingModules(),
      });
      void queryClient.prefetchQuery({ queryKey: ["rollout"], queryFn: () => api.getRolloutConfigs() });
      void queryClient.prefetchQuery({ queryKey: ["datasets"], queryFn: () => api.getDatasets() });
      void queryClient.prefetchQuery({ queryKey: ["models"], queryFn: () => api.getModels() });
    });

    return () => {
      if (typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(id as number);
      } else {
        clearTimeout(id as number);
      }
    };
  }, [router, queryClient]);

  return null;
}

export function prefetchRouteData(
  queryClient: ReturnType<typeof useQueryClient>,
  href: string
) {
  if (href === "/dashboard" || href.startsWith("/dashboard?")) {
    void queryClient.prefetchQuery({ queryKey: ["impact"], queryFn: () => api.getImpactMetrics() });
    void queryClient.prefetchQuery({ queryKey: ["emails"], queryFn: () => api.getEmails() });
  } else if (href.startsWith("/dashboard/emails")) {
    void queryClient.prefetchQuery({ queryKey: ["emails"], queryFn: () => api.getEmails() });
  } else if (href.startsWith("/dashboard/quarantine")) {
    void queryClient.prefetchQuery({
      queryKey: ["emails", "quarantined"],
      queryFn: () => api.getEmails("quarantined"),
    });
  } else if (href.startsWith("/dashboard/mlops")) {
    void queryClient.prefetchQuery({ queryKey: ["datasets"], queryFn: () => api.getDatasets() });
    void queryClient.prefetchQuery({ queryKey: ["models"], queryFn: () => api.getModels() });
    void queryClient.prefetchQuery({ queryKey: ["training-runs"], queryFn: () => api.getTrainingRuns() });
  } else if (href.startsWith("/dashboard/training")) {
    void queryClient.prefetchQuery({
      queryKey: ["training-modules"],
      queryFn: () => api.getTrainingModules(),
    });
  } else if (href.startsWith("/dashboard/rollout") || href.startsWith("/dashboard/admin")) {
    void queryClient.prefetchQuery({ queryKey: ["rollout"], queryFn: () => api.getRolloutConfigs() });
    void queryClient.prefetchQuery({ queryKey: ["leaderboard"], queryFn: () => api.getLeaderboard() });
  } else if (href.startsWith("/dashboard/impact")) {
    void queryClient.prefetchQuery({ queryKey: ["impact"], queryFn: () => api.getImpactMetrics() });
  } else if (href.startsWith("/dashboard/integrations")) {
    void queryClient.prefetchQuery({
      queryKey: ["integration-status"],
      queryFn: () => api.getIntegrationStatus(),
    });
  }
}
