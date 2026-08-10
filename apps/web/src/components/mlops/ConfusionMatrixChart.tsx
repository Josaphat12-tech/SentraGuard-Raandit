"use client";

import { useState } from "react";
import { CHART_COLORS } from "./chart-theme";

interface Props {
  matrix: number[][];
  labels: string[];
}

export function ConfusionMatrixChart({ matrix, labels }: Props) {
  const [selected, setSelected] = useState<{ row: number; col: number; value: number } | null>(null);
  const maxVal = Math.max(...matrix.flat(), 1);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[280px] border-collapse text-sm" role="grid" aria-label="Confusion matrix">
          <thead>
            <tr>
              <th className="p-2 text-left text-text-muted" scope="col" />
              {labels.map((label) => (
                <th key={label} className="p-2 text-center font-mono text-xs text-text-muted" scope="col">
                  Pred: {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, ri) => (
              <tr key={labels[ri] ?? ri}>
                <th className="p-2 text-left font-mono text-xs text-text-muted" scope="row">
                  Actual: {labels[ri]}
                </th>
                {row.map((val, ci) => {
                  const intensity = val / maxVal;
                  const isDiag = ri === ci;
                  const isSelected = selected?.row === ri && selected?.col === ci;
                  return (
                    <td key={ci} className="p-1">
                      <button
                        type="button"
                        onClick={() => setSelected({ row: ri, col: ci, value: val })}
                        className={`flex h-14 w-full items-center justify-center rounded-lg font-mono text-sm transition-all focus:outline-none focus:ring-2 focus:ring-brass ${
                          isSelected ? "ring-2 ring-brass" : ""
                        }`}
                        style={{
                          background: isDiag
                            ? `rgba(63, 167, 150, ${0.15 + intensity * 0.65})`
                            : `rgba(225, 85, 84, ${0.1 + intensity * 0.5})`,
                          color: intensity > 0.5 ? "#fff" : CHART_COLORS.muted,
                        }}
                        aria-label={`${labels[ri]} predicted as ${labels[ci]}: ${val} samples`}
                      >
                        {val}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <p className="font-mono text-xs text-text-muted">
          Selected cell: {labels[selected.row]} → {labels[selected.col]} = {selected.value} samples
        </p>
      )}
    </div>
  );
}
