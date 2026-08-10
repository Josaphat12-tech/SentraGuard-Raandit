"use client";

import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/layout/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { Shield, Target, Star } from "lucide-react";

export default function ImpactPage() {
  const { data: impact, isLoading } = useQuery({
    queryKey: ["impact"],
    queryFn: () => api.getImpactMetrics(),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="ROI & Impact"
        description="Leadership buy-in metrics — proof that the platform pays for itself"
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => <CardSkeleton key={i} />)}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard
            label="Fraud attempts blocked"
            value={impact?.fraud_stopped_this_month ?? 0}
            icon={Shield}
            accent="teal"
          />
          <StatCard
            label="Total detections"
            value={impact?.total_detections ?? 0}
            icon={Target}
            accent="brass"
          />
          <StatCard
            label="Net-Easy Score"
            value={`${impact?.net_easy_score ?? "—"}/5`}
            icon={Star}
            accent="brass"
          />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Business Impact Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-text-muted">
          <p>
            Production models are blocking high-risk mail across Raandit branches with a{" "}
            <span className="text-brass font-medium">{impact?.quarantine_rate ?? 0}%</span> quarantine rate
            on flagged traffic.
          </p>
          <p>
            Staff have acknowledged{" "}
            <span className="text-teal font-medium">{impact?.good_catches ?? 0}</span> Good Catches —
            feeding the continuous-learning loop that the Raandit research study identified as critical
            for trust and adoption.
          </p>
          <p className="text-sm">
            Training completion currently sits at{" "}
            <span className="font-mono text-text-primary">{impact?.training_completion_rate ?? 0}%</span>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
