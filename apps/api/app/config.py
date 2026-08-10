from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Brand
    brand_name: str = "SentraGuard"
    brand_company: str = "Raandit Enterprise"
    brand_location: str = "Juba, South Sudan"
    developer_name: str = "Jok Mayen"
    developer_reg_no: str = "VU-MCB-2503-0950-EVE"

    # Database
    database_url: str = "postgresql+asyncpg://sentraguard:change_me@localhost:5443/sentraguard"
    database_url_sync: str = "postgresql://sentraguard:change_me@localhost:5443/sentraguard"

    # Redis
    redis_url: str = "redis://localhost:6390/0"
    celery_broker_url: str = "redis://localhost:6390/1"
    celery_result_backend: str = "redis://localhost:6390/2"

    # Auth
    secret_key: str = "change-me-in-production-use-long-random-string"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 30
    jwt_refresh_token_expire_days: int = 7
    encryption_key: str = "change-me-fernet-key"

    # CORS
    cors_origins: str = "http://localhost:3001"

    # MinIO / S3
    s3_endpoint_url: str = "http://localhost:9100"
    aws_access_key_id: str = "sentraguard_minio"
    aws_secret_access_key: str = "change_me_minio_password"
    minio_bucket_datasets: str = "sentraguard-datasets"
    minio_bucket_models: str = "sentraguard-models"
    minio_bucket_reports: str = "sentraguard-reports"

    # MLflow
    mlflow_tracking_uri: str = "http://localhost:5001"

    # ML
    ml_service_mode: str = "lightweight"
    enable_cloud_ml: bool = False
    enable_drift_detection: bool = True
    enable_canary_deployment: bool = False
    spacy_model: str = "en_core_web_sm"

    # Microsoft Graph
    ms_graph_tenant_id: str = ""
    ms_graph_client_id: str = ""
    ms_graph_client_secret: str = ""
    ms_graph_redirect_uri: str = "http://localhost:8020/api/v1/integrations/graph/callback"

    # SMTP
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "noreply@sentraguard.local"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
