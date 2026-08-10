"use client";

import { useQuery } from "@tanstack/react-query";
import { Trophy, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";

export default function RolloutPage() {
  const { data: configs, isLoading, isError, refetch } = useQuery({
    queryKey: ["rollout"],
    queryFn: () => api.getRolloutConfigs(),
  });
  const { data: leaderboard } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => api.getLeaderboard(),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rollout & Adoption"
        description="Phased deployment manager — Diffusion of Innovation in action"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-brass" /> Branch Rollout Stages
            </CardTitle>
            <CardDescription>Pilot → Staged → Full per branch</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              [1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)
            ) : isError ? (
              <div className="py-6 text-center">
                <p className="text-sm text-text-muted mb-3">Could not load rollout configs.</p>
                <Button variant="secondary" size="sm" onClick={() => refetch()}>Retry</Button>
              </div>
            ) : configs?.length ? (
              configs.map((c) => (
                <div key={c.id} className="rounded-xl bg-base-elevated/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-sm">{c.branch_name || c.branch_id.slice(0, 8)}</p>
                      {c.branch_code && (
                        <p className="font-mono text-[10px] text-text-muted">{c.branch_code}</p>
                      )}
                    </div>
                    <Badge variant="warning">{c.stage}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-text-muted">
                    <span>Usage: {c.adoption_metrics?.usage_pct ?? "—"}%</span>
                    <span>Training: {c.adoption_metrics?.training_completion_pct ?? "—"}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-base">
                    <div
                      className="h-full rounded-full bg-brass transition-all"
                      style={{ width: `${c.adoption_metrics?.usage_pct ?? 0}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-text-muted">No rollout configs yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-brass" /> Good Catch Leaderboard
            </CardTitle>
            <CardDescription>Top reporters this period — social norms in action</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {leaderboard?.length ? (
              leaderboard.map((entry, i) => (
                <div
                  key={entry.full_name}
                  className="flex items-center justify-between rounded-xl bg-base-elevated/50 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                        i === 0 ? "bg-brass text-text-inverse" : "bg-base text-text-muted"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="text-sm font-medium">{entry.full_name}</span>
                  </div>
                  <span className="font-mono text-sm text-brass">{entry.good_catch_count}</span>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-text-muted">
                No reports yet. Be the first Good Catch.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
