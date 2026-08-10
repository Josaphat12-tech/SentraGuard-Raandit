import { getApiUrl } from "./brand";
import type {
  Dataset,
  DatasetVersion,
  DriftReport,
  EDAStats,
  EvaluationData,
  GraphStatus,
  IntegrationSource,
  ModelCompareResult,
  ModelVersion,
  TrainingRun,
} from "@/types/mlops";

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  organization_id: string;
  branch_id: string | null;
  is_active: boolean;
  safety_score: number;
  good_catch_count: number;
  roles: string[];
  permissions: string[];
}

export interface Email {
  id: string;
  subject: string | null;
  sender: string | null;
  status: string;
  received_at: string | null;
  created_at: string;
  body_text?: string | null;
}

export interface RolloutConfig {
  id: string;
  branch_id: string;
  branch_name?: string;
  branch_code?: string;
  stage: string;
  feature_flags: Record<string, unknown>;
  adoption_metrics: Record<string, number>;
}

export interface TrainingModule {
  id: string;
  title: string;
  slug: string;
  content_type: string;
  content: { slides: Array<{ title: string; body: string }> };
  duration_minutes: number;
  difficulty: string;
  tags: string[];
  completed?: boolean;
}

export interface ImpactMetrics {
  fraud_stopped_this_month: number;
  total_detections: number;
  quarantine_rate: number;
  good_catches: number;
  training_completion_rate: number;
  net_easy_score: number | null;
}

class ApiClient {
  private refreshing: Promise<string | null> | null = null;

  private getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("access_token");
  }

  private async refreshAccessToken(): Promise<string | null> {
    if (this.refreshing) return this.refreshing;
    this.refreshing = (async () => {
      const refresh = localStorage.getItem("refresh_token");
      if (!refresh) return null;
      try {
        const res = await fetch(`${getApiUrl()}/api/v1/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refresh }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as TokenResponse;
        localStorage.setItem("access_token", data.access_token);
        localStorage.setItem("refresh_token", data.refresh_token);
        return data.access_token;
      } catch {
        return null;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  private async request<T>(path: string, options: RequestInit = {}, retried = false): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };
    const isForm = options.body instanceof FormData;
    if (!isForm) {
      headers["Content-Type"] = "application/json";
    }
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${getApiUrl()}${path}`, { ...options, headers });
    if (res.status === 401 && !retried && !path.includes("/auth/login") && !path.includes("/auth/refresh")) {
      const newToken = await this.refreshAccessToken();
      if (newToken) {
        return this.request<T>(path, options, true);
      }
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      const detail = err.detail;
      throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
    }
    if (res.status === 204) return undefined as T;
    return res.json();
  }

  async login(email: string, password: string): Promise<TokenResponse> {
    return this.request("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  }

  async refresh(refreshToken: string): Promise<TokenResponse> {
    return this.request("/api/v1/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
  }

  async getMe(): Promise<User> {
    return this.request("/api/v1/auth/me");
  }

  async getEmails(status?: string): Promise<Email[]> {
    const q = status ? `?status_filter=${status}` : "";
    return this.request(`/api/v1/emails${q}`);
  }

  async getEmail(emailId: string): Promise<Email> {
    return this.request(`/api/v1/emails/${emailId}`);
  }

  async getDetection(emailId: string): Promise<Detection> {
    return this.request(`/api/v1/emails/${emailId}/detection`);
  }

  async reportEmail(emailId: string, comment?: string): Promise<unknown> {
    return this.request(`/api/v1/emails/${emailId}/report`, {
      method: "POST",
      body: JSON.stringify({ email_id: emailId, report_type: "suspicious", comment }),
    });
  }

  async getImpactMetrics(): Promise<ImpactMetrics> {
    return this.request("/api/v1/admin/impact");
  }

  async getLeaderboard(): Promise<Array<{ full_name: string; good_catch_count: number; safety_score: number }>> {
    return this.request("/api/v1/admin/leaderboard");
  }

  async getModels(): Promise<ModelVersion[]> {
    return this.request("/api/v1/mlops/models");
  }

  async getDatasets(): Promise<Dataset[]> {
    return this.request("/api/v1/mlops/datasets");
  }

  async getDatasetVersions(datasetId: string): Promise<DatasetVersion[]> {
    return this.request(`/api/v1/mlops/datasets/${datasetId}/versions`);
  }

  async getDatasetEDA(versionId: string): Promise<EDAStats> {
    return this.request(`/api/v1/mlops/dataset-versions/${versionId}/eda`);
  }

  async createDataset(name: string, description?: string, tags: string[] = []): Promise<Dataset> {
    return this.request("/api/v1/mlops/datasets", {
      method: "POST",
      body: JSON.stringify({ name, description, tags }),
    });
  }

  async uploadDataset(datasetId: string, file: File): Promise<{ version_id: string }> {
    const form = new FormData();
    form.append("file", file);
    return this.request(`/api/v1/mlops/datasets/${datasetId}/upload`, {
      method: "POST",
      body: form,
    });
  }

  async getTrainingRuns(): Promise<TrainingRun[]> {
    return this.request("/api/v1/mlops/training-runs");
  }

  async startTraining(payload: {
    dataset_version_id: string;
    model_type: string;
    preset?: string;
    hyperparameters?: Record<string, number>;
  }): Promise<TrainingRun> {
    return this.request("/api/v1/mlops/training-runs", {
      method: "POST",
      body: JSON.stringify({ model_family: "lightweight", ...payload }),
    });
  }

  async getTrainingEvaluation(runId: string): Promise<EvaluationData> {
    return this.request(`/api/v1/mlops/training-runs/${runId}/evaluation`);
  }

  async compareModels(modelIds: string[]): Promise<ModelCompareResult> {
    return this.request(`/api/v1/mlops/models/compare?model_ids=${modelIds.join(",")}`);
  }

  async promoteModel(modelId: string, reason: string): Promise<{ message: string }> {
    return this.request(`/api/v1/mlops/models/${modelId}/promote`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  }

  async rollbackModel(modelId: string, reason: string): Promise<{ message: string }> {
    return this.request(`/api/v1/mlops/models/${modelId}/rollback`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  }

  async updateModelStage(modelId: string, stage: string, reason = ""): Promise<unknown> {
    return this.request(`/api/v1/mlops/models/${modelId}/stage`, {
      method: "POST",
      body: JSON.stringify({ stage, reason }),
    });
  }

  async getDriftReports(): Promise<DriftReport[]> {
    return this.request("/api/v1/mlops/drift-reports");
  }

  async getModelDrift(modelId: string): Promise<DriftReport> {
    return this.request(`/api/v1/mlops/models/${modelId}/drift`);
  }

  async getIntegrationStatus(): Promise<GraphStatus> {
    return this.request("/api/v1/integrations/status");
  }

  async getIntegrations(): Promise<IntegrationSource[]> {
    return this.request("/api/v1/integrations");
  }

  async createIntegration(name = "Outlook Mailbox"): Promise<IntegrationSource> {
    return this.request("/api/v1/integrations", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
  }

  async getGraphAuthorizeUrl(sourceId: string): Promise<{ authorize_url: string }> {
    return this.request(`/api/v1/integrations/graph/authorize?source_id=${sourceId}`);
  }

  async syncIntegration(sourceId: string): Promise<{ message: string }> {
    return this.request(`/api/v1/integrations/${sourceId}/sync`, { method: "POST" });
  }

  async deleteIntegration(sourceId: string): Promise<void> {
    return this.request(`/api/v1/integrations/${sourceId}`, { method: "DELETE" });
  }

  async getBrand() {
    return this.request("/api/v1/brand");
  }

  async releaseFromQuarantine(emailId: string, reason: string): Promise<{ message: string }> {
    return this.request(`/api/v1/quarantine/${emailId}/release?reason=${encodeURIComponent(reason)}`, {
      method: "POST",
    });
  }

  async getQuarantined(): Promise<Detection[]> {
    return this.request("/api/v1/quarantine/list");
  }

  async getRolloutConfigs(): Promise<RolloutConfig[]> {
    return this.request("/api/v1/admin/rollout");
  }

  async getTrainingModules(): Promise<TrainingModule[]> {
    return this.request("/api/v1/training/modules");
  }

  async completeTrainingModule(moduleId: string): Promise<{ message: string; safety_score: number }> {
    return this.request(`/api/v1/training/modules/${moduleId}/complete`, { method: "POST" });
  }

  async uploadEmail(file: File): Promise<{ id: string; status: string }> {
    const form = new FormData();
    form.append("file", file);
    return this.request("/api/v1/emails/upload", { method: "POST", body: form });
  }
}

export const api = new ApiClient();
