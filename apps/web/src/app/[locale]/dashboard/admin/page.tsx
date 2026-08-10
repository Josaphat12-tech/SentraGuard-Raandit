"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, Link2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";

export default function AdminPage() {
  const { data: graphStatus } = useQuery({
    queryKey: ["integration-status"],
    queryFn: () => api.getIntegrationStatus(),
  });
  const { data: rollout, isLoading } = useQuery({
    queryKey: ["rollout"],
    queryFn: () => api.getRolloutConfigs(),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organisational Console"
        description="Branches, policies, and integration posture at a glance"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-brass" /> Branches
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading ? (
              [1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)
            ) : rollout?.length ? (
              rollout.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl bg-base-elevated/50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">{c.branch_name || "Branch"}</p>
                    <p className="font-mono text-[10px] text-text-muted">{c.branch_code}</p>
                  </div>
                  <Badge variant="safe">{c.stage}</Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-text-muted">No branches configured.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-brass" /> Integration Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-text-muted">Microsoft Graph</span>
              <Badge variant={graphStatus?.configured ? "safe" : "warning"}>
                {graphStatus?.configured ? "Configured" : "Not configured"}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Manual .eml upload</span>
              <Badge variant="safe">Available</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Dataset formats</span>
              <span className="font-mono text-xs text-brass">CSV · EML · MBOX · DOCX</span>
            </div>
            <Link href="/dashboard/integrations">
              <Button variant="secondary" size="sm" className="mt-2 w-full">
                Manage integrations
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
