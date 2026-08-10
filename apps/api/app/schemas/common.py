from datetime import datetime
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class OrganizationResponse(BaseModel):
    id: UUID
    name: str
    slug: str
    ml_mode: str
    is_active: bool

    model_config = {"from_attributes": True}


class BranchResponse(BaseModel):
    id: UUID
    organization_id: UUID
    name: str
    code: str
    location: Optional[str]
    ml_mode: str
    rollout_stage: str
    is_active: bool

    model_config = {"from_attributes": True}


class EmailResponse(BaseModel):
    id: UUID
    subject: Optional[str]
    sender: Optional[str]
    status: str
    received_at: Optional[datetime]
    created_at: datetime
    body_text: Optional[str] = None

    model_config = {"from_attributes": True}


class DetectionResponse(BaseModel):
    id: UUID
    email_id: UUID
    risk_score: float
    risk_level: str
    classification: str
    confidence: float
    explanation: dict[str, Any]
    model_family: str
    is_overridden: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class FeedbackCreate(BaseModel):
    email_id: UUID
    report_type: str = "suspicious"
    comment: Optional[str] = None


class FeedbackResponse(BaseModel):
    id: UUID
    email_id: UUID
    report_type: str
    status: str
    good_catch_acknowledged: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class DatasetCreate(BaseModel):
    name: str
    description: Optional[str] = None
    tags: list[str] = Field(default_factory=list)


class DatasetResponse(BaseModel):
    id: UUID
    name: str
    description: Optional[str]
    tags: list[str]
    current_version_id: Optional[UUID]
    created_at: datetime

    model_config = {"from_attributes": True}


class TrainingRunCreate(BaseModel):
    dataset_version_id: UUID
    model_type: str
    model_family: str = "lightweight"
    hyperparameters: dict[str, Any] = Field(default_factory=dict)
    preset: Optional[str] = None  # balanced | fast | max_accuracy


class TrainingRunResponse(BaseModel):
    id: UUID
    model_type: str
    model_family: str
    status: str
    metrics: dict[str, Any]
    celery_task_id: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class ModelVersionResponse(BaseModel):
    id: UUID
    name: str
    version: str
    model_type: str
    model_family: str
    lifecycle_stage: str
    metrics: dict[str, Any]
    report_card: dict[str, Any]
    canary_traffic_pct: float
    created_at: datetime

    model_config = {"from_attributes": True}


class ModelPromoteRequest(BaseModel):
    reason: str


class DatasetVersionResponse(BaseModel):
    id: UUID
    dataset_id: UUID
    version_number: int
    storage_path: str
    content_hash: str
    row_count: int
    class_distribution: dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}


class EDAStatsResponse(BaseModel):
    version_id: str
    row_count: int
    class_balance: dict[str, int]
    imbalance_ratio: Optional[float]
    imbalance_warning: bool
    warnings: list[str]
    missing_values: dict[str, float]
    text_stats: dict[str, Any]
    header_anomalies: dict[str, float]
    correlation_matrix: dict[str, Any]


class EvaluationResponse(BaseModel):
    training_run_id: UUID
    metrics: dict[str, Any]
    evaluation: dict[str, Any]
    status: str


class ModelCompareResponse(BaseModel):
    models: list[dict[str, Any]]
    diff: dict[str, Any]
    winner: Optional[str]


class DriftReportResponse(BaseModel):
    id: UUID
    model_version_id: UUID
    drift_score: float
    threshold: float
    feature_drifts: dict[str, Any]
    alert_triggered: bool
    recommendation: Optional[str]
    drift_timeline: list[dict[str, Any]] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class ModelStageRequest(BaseModel):
    stage: str
    reason: str = ""


class IntegrationSourceResponse(BaseModel):
    id: UUID
    name: str
    source_type: str
    is_active: bool
    last_sync_at: Optional[datetime]
    sync_status: str
    config_summary: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime

    model_config = {"from_attributes": True}


class GraphStatusResponse(BaseModel):
    configured: bool
    tenant_id_set: bool
    client_id_set: bool
    client_secret_set: bool
    redirect_uri: str
    message: str


class IntegrationCreateRequest(BaseModel):
    name: str = "Outlook Mailbox"
    branch_id: Optional[UUID] = None


class ImpactMetricResponse(BaseModel):
    fraud_stopped_this_month: int
    total_detections: int
    quarantine_rate: float
    good_catches: int
    training_completion_rate: float
    net_easy_score: Optional[float] = None


class RolloutConfigResponse(BaseModel):
    id: UUID
    branch_id: UUID
    stage: str
    feature_flags: dict[str, Any]
    adoption_metrics: dict[str, Any]

    model_config = {"from_attributes": True}


class NotificationResponse(BaseModel):
    id: UUID
    title: str
    message: str
    notification_type: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class BrandInfo(BaseModel):
    name: str
    company: str
    location: str
    developer_name: str
    developer_reg_no: str
