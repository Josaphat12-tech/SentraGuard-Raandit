"use client";

import { motion } from "framer-motion";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  trend?: { value: number; label: string };
  accent?: "brass" | "teal" | "alert";
  delay?: number;
}

export function StatCard({ label, value, icon: Icon, trend, accent = "brass", delay = 0 }: StatCardProps) {
  const accentColors = {
    brass: "text-brass",
    teal: "text-teal",
    alert: "text-alert",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
    >
      <Card className="group relative overflow-hidden transition-all hover:border-brass/20 hover:shadow-lantern">
        <div className="absolute -end-4 -top-4 h-24 w-24 rounded-full bg-brass/5 blur-2xl transition-all group-hover:bg-brass/10" />
        <CardContent className="relative">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-text-muted">{label}</p>
              <p className={cn("mt-2 font-display text-3xl font-bold tabular-nums sm:text-4xl", accentColors[accent])}>
                {value}
              </p>
              {trend && (
                <div className="mt-2 flex items-center gap-1 text-xs">
                  {trend.value >= 0 ? (
                    <TrendingUp className="h-3 w-3 text-teal" />
                  ) : (
                    <TrendingDown className="h-3 w-3 text-alert" />
                  )}
                  <span className={trend.value >= 0 ? "text-teal" : "text-alert"}>{trend.label}</span>
                </div>
              )}
            </div>
            {Icon && (
              <div className="rounded-xl bg-base-elevated/80 p-2.5">
                <Icon className={cn("h-5 w-5", accentColors[accent])} />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
