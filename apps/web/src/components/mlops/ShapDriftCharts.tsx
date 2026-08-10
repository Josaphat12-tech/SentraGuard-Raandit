"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS, CHART_THEME } from "./chart-theme";

interface Props {
  features: Array<{ feature: string; importance: number }>;
}

export function ShapBarChart({ features }: Props) {
  const data = features.slice(0, 12).map((f) => ({
    feature: f.feature.length > 18 ? `${f.feature.slice(0, 18)}…` : f.feature,
    importance: Math.round(f.importance * 1000) / 10,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid {...CHART_THEME.grid} horizontal={false} />
        <XAxis type="number" {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted }} />
        <YAxis type="category" dataKey="feature" width={120} {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted, fontSize: 10 }} />
        <Tooltip {...CHART_THEME.tooltip} formatter={(v: number) => [`${v}%`, "Importance"]} />
        <Bar dataKey="importance" fill={CHART_COLORS.brass} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface DriftProps {
  timeline: Array<{ date: string; score: number }>;
  threshold: number;
}

export function DriftTimelineChart({ timeline, threshold }: DriftProps) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={timeline} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid {...CHART_THEME.grid} />
        <XAxis dataKey="date" {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted, fontSize: 10 }} />
        <YAxis domain={[0, Math.max(threshold * 1.5, 0.2)]} {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted }} />
        <Tooltip {...CHART_THEME.tooltip} />
        <Bar
          dataKey="score"
          fill={CHART_COLORS.teal}
          radius={[4, 4, 0, 0]}
          name="Drift score"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface LearningProps {
  trainSizes: number[];
  trainScores: number[];
  valScores: number[];
}

export function LearningCurveChart({ trainSizes, trainScores, valScores }: LearningProps) {
  const data = trainSizes.map((size, i) => ({
    size,
    train: Math.round(trainScores[i] * 1000) / 10,
    val: Math.round(valScores[i] * 1000) / 10,
  }));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid {...CHART_THEME.grid} />
        <XAxis dataKey="size" {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted }} />
        <YAxis domain={[0, 100]} {...CHART_THEME.axis} tick={{ fill: CHART_COLORS.muted }} />
        <Tooltip {...CHART_THEME.tooltip} />
        <Bar dataKey="train" fill={CHART_COLORS.brass} name="Train F1" radius={[4, 4, 0, 0]} />
        <Bar dataKey="val" fill={CHART_COLORS.teal} name="Validation F1" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
