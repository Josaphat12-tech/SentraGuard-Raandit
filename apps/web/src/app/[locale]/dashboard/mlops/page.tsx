"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { Database, FlaskConical, LineChart, Rocket, Sparkles, Upload, Wrench } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { InfoPanel } from "@/components/mlops/InfoPanel";
import { ModelKanban } from "@/components/mlops/ModelKanban";
import { useTrainingProgress } from "@/hooks/useTrainingProgress";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import type { MLOpsStep } from "@/types/mlops";

const ChartFallback = () => (
  <div className="h-48 animate-pulse rounded-xl bg-base-elevated/50" />
);

const ClassBalanceChart = dynamic(
  () => import("@/components/mlops/ClassBalanceChart").then((m) => m.ClassBalanceChart),
  { ssr: false, loading: ChartFallback }
);
const ConfusionMatrixChart = dynamic(
  () => import("@/components/mlops/ConfusionMatrixChart").then((m) => m.ConfusionMatrixChart),
  { ssr: false, loading: ChartFallback }
);
const PRCurveChart = dynamic(
  () => import("@/components/mlops/CurveCharts").then((m) => m.PRCurveChart),
  { ssr: false, loading: ChartFallback }
);
const ROCCurveChart = dynamic(
  () => import("@/components/mlops/CurveCharts").then((m) => m.ROCCurveChart),
  { ssr: false, loading: ChartFallback }
);
const MissingValuesChart = dynamic(
  () => import("@/components/mlops/MissingValuesChart").then((m) => m.MissingValuesChart),
  { ssr: false, loading: ChartFallback }
);
const DriftTimelineChart = dynamic(
  () => import("@/components/mlops/ShapDriftCharts").then((m) => m.DriftTimelineChart),
  { ssr: false, loading: ChartFallback }
);
const LearningCurveChart = dynamic(
  () => import("@/components/mlops/ShapDriftCharts").then((m) => m.LearningCurveChart),
  { ssr: false, loading: ChartFallback }
);
const ShapBarChart = dynamic(
  () => import("@/components/mlops/ShapDriftCharts").then((m) => m.ShapBarChart),
  { ssr: false, loading: ChartFallback }
);

const STEPS: { id: MLOpsStep; icon: typeof Database }[] = [
  { id: "dataset", icon: Database },
  { id: "eda", icon: LineChart },
  { id: "clean", icon: Wrench },
  { id: "train", icon: FlaskConical },
  { id: "evaluate", icon: Sparkles },
  { id: "deploy", icon: Rocket },
];

const PRESETS = [
  { id: "balanced", label: "Balanced" },
  { id: "fast", label: "Fast" },
  { id: "max_accuracy", label: "Max Accuracy" },
] as const;

const ACCEPTED_DATASET_EXTENSIONS = [".csv", ".eml", ".mbox", ".docx"] as const;
const ACCEPTED_DATASET_ACCEPT = ACCEPTED_DATASET_EXTENSIONS.join(",");

function isAcceptedDatasetFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return ACCEPTED_DATASET_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export default function MLOpsPage() {
  const t = useTranslations("mlops");
  const reduceMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuthStore();
  const canManage = hasPermission("mlops:manage");
  const canTrain = hasPermission("mlops:train");
  const canDeploy = hasPermission("mlops:deploy");

  const [step, setStep] = useState<MLOpsStep>("dataset");
  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [compareRunId, setCompareRunId] = useState<string | null>(null);
  const [preset, setPreset] = useState<string>("balanced");
  const [modelType, setModelType] = useState("random_forest");
  const [activeTrainingId, setActiveTrainingId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: datasets } = useQuery({ queryKey: ["datasets"], queryFn: () => api.getDatasets() });
  const { data: models, refetch: refetchModels } = useQuery({ queryKey: ["models"], queryFn: () => api.getModels() });
  const { data: runs, refetch: refetchRuns } = useQuery({ queryKey: ["training-runs"], queryFn: () => api.getTrainingRuns() });

  const activeDatasetId = selectedDatasetId ?? datasets?.[0]?.id ?? null;
  const activeVersionId = selectedVersionId ?? datasets?.[0]?.current_version_id ?? null;

  const { data: versions } = useQuery({
    queryKey: ["dataset-versions", activeDatasetId],
    queryFn: () => api.getDatasetVersions(activeDatasetId!),
    enabled: !!activeDatasetId,
  });

  const { data: eda } = useQuery({
    queryKey: ["eda", activeVersionId],
    queryFn: () => api.getDatasetEDA(activeVersionId!),
    enabled: !!activeVersionId && (step === "eda" || step === "clean"),
  });

  const evalRunId = selectedRunId ?? runs?.find((r) => r.status === "completed")?.id ?? null;
  const { data: evaluation } = useQuery({
    queryKey: ["evaluation", evalRunId],
    queryFn: () => api.getTrainingEvaluation(evalRunId!),
    enabled: !!evalRunId && step === "evaluate",
    refetchInterval: (q) => (q.state.data?.status === "running" ? 3000 : false),
  });

  const compareEvalRunId = compareRunId ?? runs?.[1]?.id ?? null;
  const { data: compareEval } = useQuery({
    queryKey: ["evaluation", compareEvalRunId],
    queryFn: () => api.getTrainingEvaluation(compareEvalRunId!),
    enabled: !!compareEvalRunId && !!evalRunId && compareEvalRunId !== evalRunId && step === "evaluate",
  });

  const productionModel = models?.find((m) => m.lifecycle_stage === "production");
  const { data: drift } = useQuery({
    queryKey: ["drift", productionModel?.id],
    queryFn: () => api.getModelDrift(productionModel!.id),
    enabled: !!productionModel?.id && step === "deploy",
    retry: false,
  });

  const compareModelIds = useMemo(() => {
    const completed = models?.filter((m) => m.metrics?.f1).slice(0, 2) ?? [];
    return completed.map((m) => m.id);
  }, [models]);

  const { data: modelCompare } = useQuery({
    queryKey: ["model-compare", compareModelIds.join(",")],
    queryFn: () => api.compareModels(compareModelIds),
    enabled: compareModelIds.length >= 2 && step === "evaluate",
  });

  const trainingProgress = useTrainingProgress(activeTrainingId, !!activeTrainingId);

  const uploadMutation = useMutation({
    mutationFn: ({ datasetId, file }: { datasetId: string; file: File }) =>
      api.uploadDataset(datasetId, file),
    onSuccess: () => {
      setUploadError(null);
      queryClient.invalidateQueries({ queryKey: ["datasets"] });
      queryClient.invalidateQueries({ queryKey: ["dataset-versions"] });
    },
    onError: (err: Error) => {
      setUploadError(err.message || t("dataset.uploadFailed"));
    },
  });

  const handleDatasetFile = useCallback(
    (datasetId: string, file: File | undefined) => {
      if (!file) return;
      if (!isAcceptedDatasetFile(file)) {
        setUploadError(t("dataset.acceptedFormats"));
        return;
      }
      setUploadError(null);
      uploadMutation.mutate({ datasetId, file });
    },
    [t, uploadMutation]
  );

  const trainMutation = useMutation({
    mutationFn: () =>
      api.startTraining({
        dataset_version_id: activeVersionId!,
        model_type: modelType,
        preset,
      }),
    onSuccess: (run) => {
      setActiveTrainingId(run.id);
      setSelectedRunId(run.id);
      refetchRuns();
    },
  });

  const promoteMutation = useMutation({
    mutationFn: (modelId: string) => api.promoteModel(modelId, "Promoted via MLOps Studio"),
    onSuccess: () => refetchModels(),
  });

  const rollbackMutation = useMutation({
    mutationFn: (modelId: string) => api.rollbackModel(modelId, "Rollback via MLOps Studio"),
    onSuccess: () => refetchModels(),
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      api.updateModelStage(id, stage, "Kanban stage update"),
    onSuccess: () => refetchModels(),
  });

  const handleStageChange = useCallback(
    (modelId: string, stage: string) => {
      if (stage === "production") {
        promoteMutation.mutate(modelId);
      } else {
        stageMutation.mutate({ id: modelId, stage });
      }
    },
    [promoteMutation, stageMutation]
  );

  const stagger = reduceMotion ? {} : { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

  const driftTimeline = Array.isArray(drift?.feature_drifts?.drift_timeline)
    ? (drift.feature_drifts.drift_timeline as Array<{ date: string; score: number }>)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold md:text-3xl">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 xl:flex-row">
        {/* Step rail */}
        <nav className="flex gap-1 overflow-x-auto rounded-xl border border-base-elevated/50 bg-base-surface/40 p-2 xl:w-48 xl:flex-col xl:overflow-visible">
          {STEPS.map(({ id, icon: Icon }, i) => (
            <button
              key={id}
              type="button"
              onClick={() => setStep(id)}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brass ${
                step === id ? "bg-brass/15 text-brass" : "text-text-muted hover:bg-base-elevated/60"
              }`}
            >
              <span className="font-mono text-xs opacity-60">{String(i + 1).padStart(2, "0")}</span>
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="whitespace-nowrap">{t(`steps.${id}`)}</span>
            </button>
          ))}
        </nav>

        {/* Main canvas */}
        <motion.div
          key={step}
          initial={reduceMotion ? false : "hidden"}
          animate="show"
          variants={stagger}
          transition={{ duration: 0.35, delay: reduceMotion ? 0 : 0.05 }}
          className="min-w-0 flex-1 space-y-4"
        >
          {step === "dataset" && (
            <div className="card">
              <h2 className="font-semibold">{t("dataset.catalog")}</h2>
              <p className="mt-1 text-xs text-text-muted">{t("dataset.acceptedFormats")}</p>
              {uploadError && (
                <p className="mt-2 text-xs text-alert" role="alert">
                  {uploadError}
                </p>
              )}
              <div className="mt-4 space-y-2">
                {datasets?.map((ds) => (
                  <button
                    key={ds.id}
                    type="button"
                    onClick={() => {
                      setSelectedDatasetId(ds.id);
                      setSelectedVersionId(ds.current_version_id);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-4 py-3 text-left transition-colors ${
                      activeDatasetId === ds.id ? "bg-brass/10 ring-1 ring-brass/30" : "bg-base-elevated/50"
                    }`}
                  >
                    <div>
                      <p className="font-medium">{ds.name}</p>
                      <p className="text-xs text-text-muted">{ds.tags?.join(", ")}</p>
                    </div>
                    {canManage && (
                      <>
                        <input
                          ref={fileRef}
                          type="file"
                          accept={ACCEPTED_DATASET_ACCEPT}
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            handleDatasetFile(ds.id, file);
                            e.target.value = "";
                          }}
                        />
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            fileRef.current?.click();
                          }}
                          onKeyDown={(e) => e.key === "Enter" && fileRef.current?.click()}
                          className="btn-secondary flex items-center gap-1 text-xs"
                        >
                          <Upload className="h-3 w-3" aria-hidden />
                          {t("dataset.upload")}
                        </span>
                      </>
                    )}
                  </button>
                )) ?? <p className="text-text-muted">{t("dataset.empty")}</p>}
              </div>
              {versions && versions.length > 0 && (
                <div className="mt-4 border-t border-base-elevated/40 pt-4">
                  <p className="text-xs font-medium text-text-muted">{t("dataset.versions")}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {versions.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVersionId(v.id)}
                        className={`rounded-lg px-3 py-1.5 font-mono text-xs ${
                          activeVersionId === v.id ? "bg-teal/20 text-teal" : "bg-base-elevated/50"
                        }`}
                      >
                        v{v.version_number} · {v.row_count} rows
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === "eda" && eda && (
            <div className="space-y-4">
              <div className="card">
                <h2 className="font-semibold">{t("eda.classBalance")}</h2>
                <div className="mt-4">
                  <ClassBalanceChart
                    classBalance={eda.class_balance}
                    imbalanceWarning={eda.imbalance_warning}
                    warnings={eda.warnings}
                  />
                </div>
              </div>
              <div className="card">
                <h2 className="font-semibold">{t("eda.missingValues")}</h2>
                <div className="mt-4">
                  <MissingValuesChart missingValues={eda.missing_values} />
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="card">
                  <h2 className="font-semibold">{t("eda.textStats")}</h2>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    {Object.entries(eda.text_stats).map(([k, v]) =>
                      typeof v === "number" ? (
                        <div key={k}>
                          <dt className="text-text-muted">{k.replace(/_/g, " ")}</dt>
                          <dd className="font-mono">{v}</dd>
                        </div>
                      ) : null
                    )}
                  </dl>
                </div>
                <div className="card">
                  <h2 className="font-semibold">{t("eda.headerAnomalies")}</h2>
                  <dl className="mt-4 space-y-2 text-sm">
                    {Object.entries(eda.header_anomalies).map(([k, v]) => (
                      <div key={k} className="flex justify-between">
                        <dt className="text-text-muted">{k.replace(/_/g, " ")}</dt>
                        <dd className="font-mono">{(v * 100).toFixed(1)}%</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </div>
          )}

          {step === "clean" && (
            <div className="card">
              <h2 className="font-semibold">{t("clean.title")}</h2>
              <p className="mt-2 text-sm text-text-muted">{t("clean.description")}</p>
              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center gap-2 rounded-lg bg-base-elevated/40 px-3 py-2">
                  <span className="badge-safe">✓</span> {t("clean.normalizeSender")}
                </li>
                <li className="flex items-center gap-2 rounded-lg bg-base-elevated/40 px-3 py-2">
                  <span className="badge-safe">✓</span> {t("clean.stripHtml")}
                </li>
                <li className="flex items-center gap-2 rounded-lg bg-base-elevated/40 px-3 py-2">
                  <span className="badge-safe">✓</span> {t("clean.deduplicate")}
                </li>
              </ul>
              {eda && (
                <p className="mt-4 font-mono text-xs text-teal">
                  {t("clean.ready", { rows: eda.row_count })}
                </p>
              )}
            </div>
          )}

          {step === "train" && (
            <div className="space-y-4">
              <div className="card">
                <h2 className="font-semibold">{t("train.configure")}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-text-muted">{t("train.modelType")}</label>
                    <select
                      value={modelType}
                      onChange={(e) => setModelType(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-base-elevated bg-base px-3 py-2 text-sm focus:border-brass focus:outline-none focus:ring-1 focus:ring-brass"
                    >
                      <option value="random_forest">Random Forest</option>
                      <option value="logistic_regression">Logistic Regression</option>
                      <option value="decision_tree">Decision Tree</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-text-muted">{t("train.preset")}</label>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPreset(p.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs ${
                            preset === p.id ? "bg-brass/20 text-brass ring-1 ring-brass/40" : "bg-base-elevated/50"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {canTrain && (
                  <button
                    type="button"
                    disabled={!activeVersionId || trainMutation.isPending}
                    onClick={() => trainMutation.mutate()}
                    className="btn-primary mt-4 text-sm"
                  >
                    {trainMutation.isPending ? t("train.starting") : t("train.start")}
                  </button>
                )}
              </div>

              {(activeTrainingId || trainingProgress.pct > 0) && (
                <div className="card">
                  <h2 className="font-semibold">{t("train.progress")}</h2>
                  <div className="mt-4">
                    <div className="h-2 overflow-hidden rounded-full bg-base-elevated">
                      <div
                        className="h-full rounded-full bg-teal transition-all duration-500"
                        style={{ width: `${trainingProgress.pct}%` }}
                        role="progressbar"
                        aria-valuenow={trainingProgress.pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      />
                    </div>
                    <p className="mt-2 font-mono text-xs text-text-muted">
                      {trainingProgress.stage && `${trainingProgress.stage}: `}
                      {trainingProgress.message || `${trainingProgress.pct}%`}
                    </p>
                  </div>
                </div>
              )}

              <div className="card">
                <h2 className="font-semibold">{t("train.history")}</h2>
                <div className="mt-4 space-y-2">
                  {runs?.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRunId(r.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-4 py-2 text-left text-sm ${
                        evalRunId === r.id ? "bg-teal/10 ring-1 ring-teal/30" : "bg-base-elevated/40"
                      }`}
                    >
                      <span className="font-mono">{r.model_type}</span>
                      <span className={r.status === "completed" ? "badge-safe" : "badge-warning"}>
                        {r.status}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === "evaluate" && evaluation && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                {Object.entries(evaluation.metrics).map(([k, v]) => (
                  <div key={k} className="card py-3 text-center">
                    <p className="font-mono text-lg text-brass">{(v * 100).toFixed(1)}%</p>
                    <p className="text-xs uppercase text-text-muted">{k}</p>
                  </div>
                ))}
              </div>

              {evaluation.evaluation.confusion_matrix && (
                <div className="card">
                  <h2 className="font-semibold">{t("evaluate.confusionMatrix")}</h2>
                  <div className="mt-4">
                    <ConfusionMatrixChart
                      matrix={evaluation.evaluation.confusion_matrix.matrix}
                      labels={evaluation.evaluation.confusion_matrix.labels}
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="card">
                  <h2 className="font-semibold">{t("evaluate.roc")}</h2>
                  <ROCCurveChart
                    rocA={evaluation.evaluation.roc_curve}
                    rocB={compareEval?.evaluation.roc_curve}
                    labelA="Primary run"
                    labelB={compareEval ? "Compare run" : undefined}
                  />
                </div>
                <div className="card">
                  <h2 className="font-semibold">{t("evaluate.pr")}</h2>
                  <PRCurveChart
                    prA={evaluation.evaluation.pr_curve}
                    prB={compareEval?.evaluation.pr_curve}
                    labelA="Primary run"
                    labelB={compareEval ? "Compare run" : undefined}
                  />
                </div>
              </div>

              {evaluation.evaluation.shap_summary && (
                <div className="card">
                  <h2 className="font-semibold">{t("evaluate.shap")}</h2>
                  <ShapBarChart features={evaluation.evaluation.shap_summary} />
                </div>
              )}

              {evaluation.evaluation.learning_curves && (
                <div className="card">
                  <h2 className="font-semibold">{t("evaluate.learningCurve")}</h2>
                  <LearningCurveChart {...evaluation.evaluation.learning_curves} />
                </div>
              )}

              {runs && runs.length > 1 && (
                <div className="card">
                  <label className="text-xs text-text-muted">{t("evaluate.compareRun")}</label>
                  <select
                    value={compareRunId ?? ""}
                    onChange={(e) => setCompareRunId(e.target.value || null)}
                    className="mt-1 w-full rounded-lg border border-base-elevated bg-base px-3 py-2 text-sm"
                  >
                    <option value="">—</option>
                    {runs.filter((r) => r.id !== evalRunId).map((r) => (
                      <option key={r.id} value={r.id}>{r.model_type} ({r.status})</option>
                    ))}
                  </select>
                </div>
              )}

              {modelCompare && (
                <div className="card overflow-x-auto">
                  <h2 className="font-semibold">{t("evaluate.modelCompare")}</h2>
                  <table className="mt-4 w-full text-sm">
                    <thead>
                      <tr className="text-left text-text-muted">
                        <th className="py-2">Metric</th>
                        <th className="py-2">{modelCompare.models[0]?.name}</th>
                        <th className="py-2">{modelCompare.models[1]?.name}</th>
                        <th className="py-2">Δ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(modelCompare.diff).map(([metric, d]) => (
                        <tr key={metric} className="border-t border-base-elevated/30">
                          <td className="py-2 font-mono">{metric}</td>
                          <td className="py-2">{d.a != null ? (d.a * 100).toFixed(1) + "%" : "—"}</td>
                          <td className="py-2">{d.b != null ? (d.b * 100).toFixed(1) + "%" : "—"}</td>
                          <td className={`py-2 font-mono ${(d.delta ?? 0) >= 0 ? "text-teal" : "text-alert"}`}>
                            {d.delta != null ? (d.delta * 100).toFixed(2) + "%" : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {step === "deploy" && (
            <div className="space-y-4">
              <div className="card">
                <h2 className="font-semibold">{t("deploy.registry")}</h2>
                <div className="mt-4">
                  <ModelKanban
                    models={models ?? []}
                    canDeploy={canDeploy}
                    onStageChange={handleStageChange}
                  />
                </div>
              </div>

              {productionModel?.report_card && (
                <div className="card border-brass/20">
                  <h2 className="font-display text-lg font-semibold text-brass">{t("deploy.reportCard")}</h2>
                  <p className="mt-3 text-sm leading-relaxed">{String(productionModel.report_card.summary)}</p>
                  {productionModel.report_card.business_impact && (
                    <p className="mt-2 text-sm text-text-muted">
                      {String(productionModel.report_card.business_impact)}
                    </p>
                  )}
                  {Array.isArray(productionModel.report_card.strengths) && (
                    <ul className="mt-4 space-y-1 text-sm">
                      {(productionModel.report_card.strengths as string[]).map((s) => (
                        <li key={s} className="text-teal">+ {s}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {canDeploy && productionModel && (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => promoteMutation.mutate(productionModel.id)}
                    className="btn-primary text-sm"
                  >
                    {t("deploy.promote")}
                  </button>
                  <button
                    type="button"
                    onClick={() => rollbackMutation.mutate(productionModel.id)}
                    className="btn-secondary text-sm"
                  >
                    {t("deploy.rollback")}
                  </button>
                </div>
              )}

              {drift && (
                <div className="card">
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold">{t("deploy.drift")}</h2>
                    <span className={drift.alert_triggered ? "badge-threat" : "badge-safe"}>
                      {drift.alert_triggered ? t("deploy.driftAlert") : t("deploy.driftOk")}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-sm">
                    Score: {drift.drift_score.toFixed(3)} / threshold {drift.threshold}
                  </p>
                  {driftTimeline.length > 0 && (
                    <div className="mt-4">
                      <DriftTimelineChart timeline={driftTimeline} threshold={drift.threshold} />
                    </div>
                  )}
                  {drift.recommendation && (
                    <p className="mt-3 text-sm text-text-muted">{drift.recommendation}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.div>

        <InfoPanel
          step={step}
          eda={eda}
          selectedRun={runs?.find((r) => r.id === evalRunId)}
          productionModel={productionModel}
        />
      </div>
    </div>
  );
}
