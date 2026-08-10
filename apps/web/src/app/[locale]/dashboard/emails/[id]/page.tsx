"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { ArrowLeft, Flag, Shield, ShieldOff } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ExplainableAIPanel } from "@/components/ExplainableAIPanel";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";

export default function EmailDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const hasPermission = useAuthStore((s) => s.hasPermission);

  const { data: email, isLoading: emailLoading, isError: emailError } = useQuery({
    queryKey: ["email", id],
    queryFn: () => api.getEmail(id),
    enabled: !!id,
  });

  const { data: detection, isLoading: detLoading } = useQuery({
    queryKey: ["detection", id],
    queryFn: () => api.getDetection(id),
    enabled: !!id,
    retry: 1,
  });

  const reportMutation = useMutation({
    mutationFn: () => api.reportEmail(id, "Reported by user"),
    onSuccess: () => {
      toast("Good catch! Your report will improve detection.", "success");
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      queryClient.invalidateQueries({ queryKey: ["impact"] });
    },
    onError: (err: Error) => toast(err.message, "error"),
  });

  const releaseMutation = useMutation({
    mutationFn: () => api.releaseFromQuarantine(id, "Released after analyst review"),
    onSuccess: () => {
      toast("Email released from quarantine", "success");
      queryClient.invalidateQueries({ queryKey: ["email", id] });
      queryClient.invalidateQueries({ queryKey: ["emails"] });
    },
    onError: (err: Error) => toast(err.message, "error"),
  });

  if (emailLoading) {
    return <Skeleton className="mx-auto h-64 max-w-3xl w-full" />;
  }

  if (emailError || !email) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link href="/dashboard/emails" className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-brass">
          <ArrowLeft className="h-4 w-4" /> Back to inbox
        </Link>
        <Card>
          <CardContent className="py-12 text-center text-text-muted">
            Email not found or you lack permission to view it.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/dashboard/emails" className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-brass">
        <ArrowLeft className="h-4 w-4" /> Back to inbox
      </Link>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold">{email.subject || "Email"}</h1>
              <p className="mt-1 text-sm text-text-muted">From: {email.sender}</p>
            </div>
            <StatusBadge status={email.status} />
          </div>

          {email.status === "quarantined" && (
            <div className="flex items-start gap-3 rounded-xl bg-alert/10 p-4">
              <Shield className="mt-0.5 h-5 w-5 shrink-0 text-alert" />
              <p className="text-sm text-alert-light">
                Auto-quarantined. Review the Explainable AI panel, then release or confirm the report.
              </p>
            </div>
          )}

          {email.body_text && (
            <div className="rounded-xl bg-base p-4 text-sm leading-relaxed text-text-muted whitespace-pre-wrap max-h-48 overflow-y-auto">
              {email.body_text.slice(0, 2000)}
              {email.body_text.length > 2000 ? "…" : ""}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={reportMutation.isPending} onClick={() => reportMutation.mutate()}>
              <Flag className="h-3.5 w-3.5" /> Report suspicious
            </Button>
            {email.status === "quarantined" && hasPermission("quarantine:manage") && (
              <Button
                variant="outline"
                size="sm"
                disabled={releaseMutation.isPending}
                onClick={() => releaseMutation.mutate()}
              >
                <ShieldOff className="h-3.5 w-3.5" /> Release
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {detLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : detection ? (
        <ExplainableAIPanel detection={detection} bodyText={email.body_text || undefined} />
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-text-muted">
            No detection data yet — analysis may still be running.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
