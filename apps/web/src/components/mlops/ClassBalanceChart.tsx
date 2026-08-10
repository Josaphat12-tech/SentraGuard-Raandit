"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle } from "lucide-react";
import { CHART_COLORS, CHART_THEME, CLASS_COLORS } from "./chart-theme";

interface Props {
  classBalance: Record<string, number>;
  imbalanceWarning?: boolean;
  warnings?: string[];
}

export function ClassBalanceChart({ classBalance, imbalanceWarning, warnings = [] }: Props) {
  const data = Object.entries(classBalance).map(([name, value], i) => ({
    name,
    value,
    fill: CLASS_COLORS[i % CLASS_COLORS.length],
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid {...CHART_THEME.grid} />
            <XAxis dataKey="name" {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted }} />
            <YAxis {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted }} />
            <Tooltip {...CHART_THEME.tooltip} />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={CLASS_COLORS[i % CLASS_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={80}
              paddingAngle={2}
            >
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={CLASS_COLORS[i % CLASS_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip {...CHART_THEME.tooltip} />
            <Legend wrapperStyle={{ fontSize: "11px", color: CHART_COLORS.muted }} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {imbalanceWarning && (
        <div className="flex items-start gap-2 rounded-lg border border-brass/30 bg-brass/5 p-3 text-sm text-brass">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            <p className="font-medium">Class imbalance detected</p>
            {warnings.map((w) => (
              <p key={w} className="mt-1 text-text-muted">{w}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
