"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Link2, Mail, RefreshCw, Trash2 } from "lucide-react";
import { api } from "@/lib/api";

export default function IntegrationsPage() {
  const t = useTranslations("integrations");
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("connected") === "1") setNotice("Outlook connected successfully.");
    if (searchParams.get("error")) setNotice(`Connection failed: ${searchParams.get("error")}`);
  }, [searchParams]);

  const { data: status } = useQuery({
    queryKey: ["integration-status"],
    queryFn: () => api.getIntegrationStatus(),
  });

  const { data: sources, refetch } = useQuery({
    queryKey: ["integrations"],
    queryFn: () => api.getIntegrations(),
  });

  const createMutation = useMutation({
    mutationFn: () => api.createIntegration(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["integrations"] }),
  });

  const syncMutation = useMutation({
    mutationFn: (id: string) => api.syncIntegration(id),
    onSuccess: () => refetch(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteIntegration(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["integrations"] }),
  });

  const connectOutlook = async (sourceId: string) => {
    const { authorize_url } = await api.getGraphAuthorizeUrl(sourceId);
    window.location.href = authorize_url;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-text-muted">{t("subtitle")}</p>
      </div>

      {notice && (
        <div className="rounded-lg border border-teal/30 bg-teal/10 px-4 py-3 text-sm text-teal">
          {notice}
        </div>
      )}

      <div className="card">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{t("graphStatus")}</h2>
          <span className={status?.configured ? "badge-safe" : "badge-warning"}>
            {status?.configured ? t("configured") : t("notConfigured")}
          </span>
        </div>
        <p className="mt-2 text-sm text-text-muted">{status?.message}</p>
        {!status?.configured && (
          <p className="mt-2 text-xs text-text-muted">{t("envHint")}</p>
        )}
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold flex items-center gap-2">
            <Mail className="h-4 w-4 text-brass" aria-hidden />
            Outlook Sources
          </h2>
          {status?.configured && (
            <button
              type="button"
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending}
              className="btn-primary text-sm"
            >
              {t("createSource")}
            </button>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {sources?.length ? sources.map((src) => (
            <div
              key={src.id}
              className="flex flex-col gap-3 rounded-lg bg-base-elevated/50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">{src.name}</p>
                <p className="text-xs text-text-muted">
                  {t("syncStatus")}: <span className="font-mono">{src.sync_status}</span>
                </p>
                {src.config_summary.account && (
                  <p className="text-xs text-text-muted">
                    {t("connectedAs")}: {src.config_summary.account}
                  </p>
                )}
                {src.last_sync_at && (
                  <p className="text-xs text-text-muted">
                    {t("lastSync")}: {new Date(src.last_sync_at).toLocaleString()}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {!src.config_summary.connected && status?.configured && (
                  <button
                    type="button"
                    onClick={() => connectOutlook(src.id)}
                    className="btn-primary flex items-center gap-1 text-xs"
                  >
                    <Link2 className="h-3 w-3" aria-hidden />
                    {t("connectOutlook")}
                  </button>
                )}
                {src.config_summary.connected && (
                  <button
                    type="button"
                    onClick={() => syncMutation.mutate(src.id)}
                    disabled={syncMutation.isPending}
                    className="btn-secondary flex items-center gap-1 text-xs"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden />
                    {t("syncNow")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(src.id)}
                  className="btn-secondary flex items-center gap-1 text-xs text-alert"
                >
                  <Trash2 className="h-3 w-3" aria-hidden />
                  {t("remove")}
                </button>
              </div>
            </div>
          )) : (
            <p className="text-text-muted">{t("noSources")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
