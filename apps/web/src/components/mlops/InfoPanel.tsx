"use client";

import type { EDAStats, MLOpsStep, ModelVersion, TrainingRun } from "@/types/mlops";

interface Props {
  step: MLOpsStep;
  eda?: EDAStats;
  selectedRun?: TrainingRun;
  productionModel?: ModelVersion;
}

export function InfoPanel({ step, eda, selectedRun, productionModel }: Props) {
  return (
    <aside className="hidden w-64 shrink-0 space-y-4 xl:block">
      <div className="card sticky top-20">
        <h3 className="font-mono text-xs uppercase tracking-wider text-brass">Context</h3>
        <p className="mt-2 text-sm capitalize text-text-muted">Step: {step}</p>

        {step === "eda" && eda && (
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-text-muted">Rows</dt>
              <dd className="font-mono">{eda.row_count.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Imbalance</dt>
              <dd className="font-mono">{eda.imbalance_ratio ?? "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Avg body len</dt>
              <dd className="font-mono">{String(eda.text_stats.avg_body_length)}</dd>
            </div>
          </dl>
        )}

        {step === "train" && selectedRun && (
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-text-muted">Model</dt>
              <dd className="font-mono">{selectedRun.model_type}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Status</dt>
              <dd className="capitalize">{selectedRun.status}</dd>
            </div>
          </dl>
        )}

        {step === "deploy" && productionModel && (
          <div className="mt-4 text-xs text-text-muted">
            <p className="font-medium text-text-primary">Production</p>
            <p className="mt-1 font-mono">{productionModel.name}</p>
            <p>{productionModel.version}</p>
          </div>
        )}

        <div className="mt-6 border-t border-base-elevated/40 pt-4 text-xs text-text-muted">
          <p>Watchpost at Dusk theme</p>
          <p className="mt-1">Brass · Teal · Explainable ML</p>
        </div>
      </div>
    </aside>
  );
}
