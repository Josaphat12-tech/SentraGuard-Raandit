"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS, CHART_THEME } from "./chart-theme";

interface CurvePoint {
  x: number;
  y: number;
}

interface Props {
  rocA?: CurvePoint[];
  rocB?: CurvePoint[];
  labelA?: string;
  labelB?: string;
}

function mergeCurves(a: CurvePoint[], b?: CurvePoint[]) {
  const len = Math.max(a.length, b?.length ?? 0);
  return Array.from({ length: len }, (_, i) => ({
    fpr: a[i]?.x ?? b?.[i]?.x ?? 0,
    tprA: a[i]?.y,
    tprB: b?.[i]?.y,
  }));
}

export function ROCCurveChart({ rocA = [], rocB, labelA = "Run A", labelB = "Run B" }: Props) {
  const data = mergeCurves(rocA, rocB);
  const baseline = data.map((d) => ({ fpr: d.fpr, random: d.fpr }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
        <CartesianGrid {...CHART_THEME.grid} />
        <XAxis
          dataKey="fpr"
          type="number"
          domain={[0, 1]}
          label={{ value: "FPR", position: "insideBottom", offset: -2, fill: CHART_COLORS.muted }}
          {...CHART_THEME.axis}
          tick={{ fill: CHART_COLORS.muted }}
        />
        <YAxis
          domain={[0, 1]}
          label={{ value: "TPR", angle: -90, position: "insideLeft", fill: CHART_COLORS.muted }}
          {...CHART_THEME.axis}
          tick={{ fill: CHART_COLORS.muted }}
        />
        <Tooltip {...CHART_THEME.tooltip} />
        <Legend wrapperStyle={{ fontSize: "11px" }} />
        <Line data={baseline} dataKey="random" stroke={CHART_COLORS.muted} strokeDasharray="4 4" dot={false} name="Random" />
        <Line data={data} dataKey="tprA" stroke={CHART_COLORS.teal} dot={false} strokeWidth={2} name={labelA} />
        {rocB && <Line data={data} dataKey="tprB" stroke={CHART_COLORS.brass} dot={false} strokeWidth={2} name={labelB} />}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function PRCurveChart({ prA = [], prB, labelA = "Run A", labelB = "Run B" }: Props) {
  const len = Math.max(prA.length, prB?.length ?? 0);
  const data = Array.from({ length: len }, (_, i) => ({
    recall: prA[i]?.x ?? prB?.[i]?.x ?? 0,
    precA: prA[i]?.y,
    precB: prB?.[i]?.y,
  }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
        <CartesianGrid {...CHART_THEME.grid} />
        <XAxis
          dataKey="recall"
          domain={[0, 1]}
          label={{ value: "Recall", position: "insideBottom", offset: -2, fill: CHART_COLORS.muted }}
          {...CHART_THEME.axis}
          tick={{ fill: CHART_COLORS.muted }}
        />
        <YAxis
          domain={[0, 1]}
          label={{ value: "Precision", angle: -90, position: "insideLeft", fill: CHART_COLORS.muted }}
          {...CHART_THEME.axis}
          tick={{ fill: CHART_COLORS.muted }}
        />
        <Tooltip {...CHART_THEME.tooltip} />
        <Legend wrapperStyle={{ fontSize: "11px" }} />
        <Line dataKey="precA" stroke={CHART_COLORS.teal} dot={false} strokeWidth={2} name={labelA} />
        {prB && <Line dataKey="precB" stroke={CHART_COLORS.brass} dot={false} strokeWidth={2} name={labelB} />}
      </LineChart>
    </ResponsiveContainer>
  );
}
