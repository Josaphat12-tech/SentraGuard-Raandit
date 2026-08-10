"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS, CHART_THEME } from "./chart-theme";

interface Props {
  missingValues: Record<string, number>;
}

function rateColor(rate: number): string {
  if (rate > 0.1) return CHART_COLORS.alert;
  if (rate > 0.05) return CHART_COLORS.brass;
  return CHART_COLORS.teal;
}

export function MissingValuesChart({ missingValues }: Props) {
  const data = Object.entries(missingValues).map(([column, rate]) => ({
    column,
    rate: rate * 100,
    fill: rateColor(rate),
  }));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid {...CHART_THEME.grid} horizontal={false} />
        <XAxis type="number" unit="%" domain={[0, "auto"]} {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted }} />
        <YAxis type="category" dataKey="column" width={90} {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted }} />
        <Tooltip
          {...CHART_THEME.tooltip}
          formatter={(value: number) => [`${value.toFixed(1)}%`, "Missing"]}
        />
        <Bar dataKey="rate" radius={[0, 4, 4, 0]}>
          {data.map((entry) => (
            <Cell key={entry.column} fill={entry.fill} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
