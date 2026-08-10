"use client";

import type { ModelVersion } from "@/types/mlops";
import { LIFECYCLE_STAGES } from "@/types/mlops";

interface Props {
  models: ModelVersion[];
  onStageChange?: (modelId: string, stage: string) => void;
  canDeploy?: boolean;
}

const STAGE_LABELS: Record<string, string> = {
  draft: "Draft",
  training: "Training",
  evaluated: "Evaluated",
  staged: "Staged",
  production: "Production",
  archived: "Archived",
};

export function ModelKanban({ models, onStageChange, canDeploy }: Props) {
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-[900px] gap-3">
        {LIFECYCLE_STAGES.map((stage) => {
          const columnModels = models.filter((m) => m.lifecycle_stage === stage);
          return (
            <div
              key={stage}
              className="flex w-44 shrink-0 flex-col rounded-xl border border-base-elevated/60 bg-base-surface/50"
            >
              <div className="border-b border-base-elevated/40 px-3 py-2">
                <p className="font-mono text-xs uppercase tracking-wider text-text-muted">
                  {STAGE_LABELS[stage]}
                </p>
                <p className="text-lg font-semibold text-brass">{columnModels.length}</p>
              </div>
              <div className="flex flex-1 flex-col gap-2 p-2">
                {columnModels.map((model) => (
                  <div
                    key={model.id}
                    className="rounded-lg border border-base-elevated/40 bg-base-elevated/30 p-2.5 text-xs"
                  >
                    <p className="truncate font-medium">{model.name}</p>
                    <p className="font-mono text-text-muted">{model.version}</p>
                    {model.metrics?.accuracy != null && model.metrics.accuracy > 0 && (
                      <p className="mt-1 font-mono text-teal">
                        {(model.metrics.accuracy * 100).toFixed(1)}% acc
                      </p>
                    )}
                    {canDeploy && stage === "evaluated" && onStageChange && (
                      <button
                        type="button"
                        onClick={() => onStageChange(model.id, "staged")}
                        className="btn-secondary mt-2 w-full py-1 text-[10px]"
                      >
                        Stage →
                      </button>
                    )}
                    {canDeploy && stage === "staged" && onStageChange && (
                      <button
                        type="button"
                        onClick={() => onStageChange(model.id, "production")}
                        className="btn-primary mt-2 w-full py-1 text-[10px]"
                      >
                        Promote
                      </button>
                    )}
                  </div>
                ))}
                {columnModels.length === 0 && (
                  <p className="py-4 text-center text-text-muted">—</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
