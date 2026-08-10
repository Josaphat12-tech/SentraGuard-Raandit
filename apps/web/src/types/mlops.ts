export interface Dataset {
  id: string;
  name: string;
  description: string | null;
  tags: string[];
  current_version_id: string | null;
  created_at: string;
}

export interface DatasetVersion {
  id: string;
  dataset_id: string;
  version_number: number;
  storage_path: string;
  content_hash: string;
  row_count: number;
  class_distribution: Record<string, number>;
  created_at: string;
}

export interface EDAStats {
  version_id: string;
  row_count: number;
  class_balance: Record<string, number>;
  imbalance_ratio: number | null;
  imbalance_warning: boolean;
  warnings: string[];
  missing_values: Record<string, number>;
  text_stats: Record<string, number | Record<string, number>>;
  header_anomalies: Record<string, number>;
  correlation_matrix: { labels: string[]; matrix: number[][] };
}

export interface TrainingRun {
  id: string;
  model_type: string;
  model_family: string;
  status: string;
  metrics: Record<string, unknown>;
  celery_task_id: string | null;
  created_at: string;
}

export interface ModelVersion {
  id: string;
  name: string;
  version: string;
  model_type: string;
  model_family: string;
  lifecycle_stage: string;
  metrics: Record<string, number>;
  report_card: Record<string, string | string[]>;
  canary_traffic_pct: number;
  created_at: string;
}

export interface EvaluationData {
  training_run_id: string;
  metrics: Record<string, number>;
  evaluation: {
    confusion_matrix?: { labels: string[]; matrix: number[][] };
    roc_curve?: Array<{ x: number; y: number }>;
    pr_curve?: Array<{ x: number; y: number }>;
    calibration?: Array<{ predicted: number; actual: number }>;
    learning_curves?: {
      train_sizes: number[];
      train_scores: number[];
      val_scores: number[];
    };
    shap_summary?: Array<{ feature: string; importance: number }>;
  };
  status: string;
}

export interface DriftReport {
  id: string;
  model_version_id: string;
  drift_score: number;
  threshold: number;
  feature_drifts: Record<string, number | Array<{ date: string; score: number }>>;
  alert_triggered: boolean;
  recommendation: string | null;
  created_at: string;
}

export interface ModelCompareResult {
  models: Array<{ id: string; name: string; version: string; metrics: Record<string, number> }>;
  diff: Record<string, { a: number | null; b: number | null; delta: number | null }>;
  winner: string | null;
}

export type MLOpsStep = "dataset" | "eda" | "clean" | "train" | "evaluate" | "deploy";

export const LIFECYCLE_STAGES = [
  "draft",
  "training",
  "evaluated",
  "staged",
  "production",
  "archived",
] as const;

export interface IntegrationSource {
  id: string;
  name: string;
  source_type: string;
  is_active: boolean;
  last_sync_at: string | null;
  sync_status: string;
  config_summary: { connected?: boolean; account?: string; expires_at?: string };
  created_at: string;
}

export interface GraphStatus {
  configured: boolean;
  tenant_id_set: boolean;
  client_id_set: boolean;
  client_secret_set: boolean;
  redirect_uri: string;
  message: string;
}

export interface TrainingProgressEvent {
  type: "training_progress";
  training_run_id: string;
  progress: number;
  stage: string;
  message: string;
}
