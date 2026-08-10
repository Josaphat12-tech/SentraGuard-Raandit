"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  AlertTriangle, ArrowRight, Brain, Mail, Shield, Sparkles, Target, Users,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LanternRing } from "@/components/LanternRing";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/layout/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { formatRelativeTime } from "@/lib/utils";

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { data: impact, isLoading: impactLoading } = useQuery({
    queryKey: ["impact"],
    queryFn: () => api.getImpactMetrics(),
  });
  const { data: emails } = useQuery({
    queryKey: ["emails"],
    queryFn: () => api.getEmails(),
  });

  const recentThreats = emails?.filter((e) => e.status === "quarantined").slice(0, 4) ?? [];
  const firstName = user?.full_name?.split(" ")[0] ?? "there";

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Your security watchpost command center"
        action={<div className="hidden sm:block"><LanternRing size={56} /></div>}
      />

      {/* Stats grid */}
      {impactLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <CardSkeleton key={i} />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Fraud stopped" value={impact?.fraud_stopped_this_month ?? 0} icon={Shield} accent="teal" delay={0} />
          <StatCard label="Total detections" value={impact?.total_detections ?? 0} icon={Target} accent="brass" delay={0.05} />
          <StatCard label="Quarantine rate" value={`${impact?.quarantine_rate ?? 0}%`} icon={AlertTriangle} accent="brass" delay={0.1} />
          <StatCard label="Good catches" value={impact?.good_catches ?? 0} icon={Sparkles} accent="teal" delay={0.15} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Recent threats */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Recent Threats</CardTitle>
            <Link href="/dashboard/emails">
              <Button variant="ghost" size="sm">View all <ArrowRight className="h-3.5 w-3.5" /></Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentThreats.length === 0 ? (
              <p className="py-8 text-center text-sm text-text-muted">No quarantined emails — looking clear.</p>
            ) : (
              recentThreats.map((email, i) => (
                <motion.div
                  key={email.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Link
                    href={`/dashboard/emails/${email.id}`}
                    className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-base-elevated/50"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-alert/10">
                      <AlertTriangle className="h-4 w-4 text-alert" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{email.subject}</p>
                      <p className="truncate text-xs text-text-muted">{email.sender}</p>
                    </div>
                    <div className="hidden shrink-0 text-end sm:block">
                      <StatusBadge status={email.status} />
                      {email.received_at && (
                        <p className="mt-1 text-[10px] text-text-muted">{formatRelativeTime(email.received_at)}</p>
                      )}
                    </div>
                  </Link>
                </motion.div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Side panel */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Safety Profile</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="relative mx-auto h-28 w-28">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#242B52" strokeWidth="8" />
                  <circle
                    cx="50" cy="50" r="42" fill="none" stroke="#3FA796" strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${(user?.safety_score ?? 0) * 2.64} 264`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-2xl font-bold text-teal">{user?.safety_score}</span>
                  <span className="text-[10px] text-text-muted">/ 100</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-base-elevated/50 p-3">
                  <p className="font-mono text-lg font-bold text-brass">{user?.good_catch_count}</p>
                  <p className="text-[10px] text-text-muted">Good catches</p>
                </div>
                <div className="rounded-xl bg-base-elevated/50 p-3">
                  <p className="font-mono text-lg font-bold">{impact?.training_completion_rate ?? 0}%</p>
                  <p className="text-[10px] text-text-muted">Training</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Quick Actions</CardTitle></CardHeader>
            <CardContent className="grid gap-2">
              {[
                { href: "/dashboard/emails", icon: Mail, label: "Flagged emails" },
                { href: "/dashboard/quarantine", icon: Shield, label: "Quarantine queue" },
                { href: "/dashboard/mlops", icon: Brain, label: "MLOps Studio" },
                { href: "/dashboard/rollout", icon: Users, label: "Adoption & rollout" },
              ].map(({ href, icon: Icon, label }) => (
                <Link key={href} href={href}>
                  <Button variant="secondary" className="w-full justify-start" size="sm">
                    <Icon className="h-4 w-4" /> {label}
                  </Button>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
