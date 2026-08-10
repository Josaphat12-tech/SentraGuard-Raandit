"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle, ShieldOff } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/layout/EmptyState";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";

export default function QuarantinePage() {
  const { toast } = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canManage = hasPermission("quarantine:manage");

  const { data: emails, isLoading, isError, refetch } = useQuery({
    queryKey: ["emails", "quarantined"],
    queryFn: () => api.getEmails("quarantined"),
  });

  const releaseMutation = useMutation({
    mutationFn: (emailId: string) =>
      api.releaseFromQuarantine(emailId, "Released after human review"),
    onSuccess: () => {
      toast("Email released from quarantine", "success");
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      queryClient.invalidateQueries({ queryKey: ["impact"] });
    },
    onError: (err: Error) => toast(err.message, "error"),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quarantine"
        description="High-risk emails isolated before they reach inboxes"
      />

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12">
            <p className="text-sm text-text-muted">Could not load quarantine queue.</p>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !emails?.length ? (
        <EmptyState
          icon={CheckCircle}
          title="Quarantine is clear"
          description="No high-risk emails are currently isolated."
          action={{ label: "View inbox", onClick: () => router.push("/dashboard/emails") }}
        />
      ) : (
        <div className="space-y-3">
          {emails.map((email) => (
            <Card key={email.id} className="border-alert/20">
              <CardContent className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-alert/10">
                    <AlertTriangle className="h-5 w-5 text-alert" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{email.subject}</p>
                      <StatusBadge status="quarantined" />
                    </div>
                    <p className="mt-1 text-sm text-text-muted">{email.sender}</p>
                    <p className="mt-3 text-sm text-alert/90">
                      Quarantine applied — review AI analysis before releasing.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/dashboard/emails/${email.id}`}>
                    <Button variant="secondary" size="sm">
                      View analysis
                    </Button>
                  </Link>
                  {canManage && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={releaseMutation.isPending}
                      onClick={() => releaseMutation.mutate(email.id)}
                    >
                      <ShieldOff className="h-3.5 w-3.5" /> Release
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
