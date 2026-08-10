import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base, TimestampMixin


class EmailSource(Base, TimestampMixin):
    __tablename__ = "email_sources"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id"))
    branch_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("branches.id"))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    source_type: Mapped[str] = mapped_column(String(50), nullable=False)  # graph | imap | manual
    config: Mapped[dict] = mapped_column(JSONB, default=dict)  # encrypted credentials stored here
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_sync_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    sync_status: Mapped[str] = mapped_column(String(50), default="idle")


class Email(Base, TimestampMixin):
    __tablename__ = "emails"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("organizations.id"))
    branch_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("branches.id"))
    source_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("email_sources.id"))
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    message_id: Mapped[Optional[str]] = mapped_column(String(500), index=True)
    subject: Mapped[Optional[str]] = mapped_column(Text)
    sender: Mapped[Optional[str]] = mapped_column(String(500))
    recipients: Mapped[dict] = mapped_column(JSONB, default=list)
    body_text: Mapped[Optional[str]] = mapped_column(Text)
    body_html: Mapped[Optional[str]] = mapped_column(Text)
    headers: Mapped[dict] = mapped_column(JSONB, default=dict)
    attachments_meta: Mapped[dict] = mapped_column(JSONB, default=list)
    raw_storage_path: Mapped[Optional[str]] = mapped_column(String(500))
    received_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(50), default="ingested")  # ingested | processed | quarantined


class EmailFeature(Base, TimestampMixin):
    __tablename__ = "email_features"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("emails.id"), unique=True)
    spf_result: Mapped[Optional[str]] = mapped_column(String(50))
    dkim_result: Mapped[Optional[str]] = mapped_column(String(50))
    dmarc_result: Mapped[Optional[str]] = mapped_column(String(50))
    sender_domain_age_days: Mapped[Optional[int]] = mapped_column(Integer)
    sender_domain_reputation: Mapped[Optional[float]] = mapped_column(Float)
    url_count: Mapped[int] = mapped_column(Integer, default=0)
    suspicious_url_count: Mapped[int] = mapped_column(Integer, default=0)
    attachment_risk_score: Mapped[float] = mapped_column(Float, default=0.0)
    header_anomaly_score: Mapped[float] = mapped_column(Float, default=0.0)
    nlp_features: Mapped[dict] = mapped_column(JSONB, default=dict)
    extracted_urls: Mapped[list] = mapped_column(JSONB, default=list)
    extracted_domains: Mapped[list] = mapped_column(JSONB, default=list)
    embedding: Mapped[Optional[list]] = mapped_column(JSONB)  # pgvector stored as JSONB fallback


class Detection(Base, TimestampMixin):
    __tablename__ = "detections"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("emails.id"))
    model_version_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("model_versions.id"))
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(50), nullable=False)  # low | medium | high | critical
    classification: Mapped[str] = mapped_column(String(50), nullable=False)  # legitimate | spam | fraud | phishing
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    explanation: Mapped[dict] = mapped_column(JSONB, default=dict)
    model_family: Mapped[str] = mapped_column(String(50), default="lightweight")
    is_overridden: Mapped[bool] = mapped_column(Boolean, default=False)
    override_reason: Mapped[Optional[str]] = mapped_column(Text)
    overridden_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))


class QuarantineAction(Base, TimestampMixin):
    __tablename__ = "quarantine_actions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("emails.id"))
    detection_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("detections.id"))
    action: Mapped[str] = mapped_column(String(50), nullable=False)  # quarantine | release | delete
    reason: Mapped[Optional[str]] = mapped_column(Text)
    performed_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    auto_action: Mapped[bool] = mapped_column(Boolean, default=True)
    threshold_used: Mapped[Optional[float]] = mapped_column(Float)


class FeedbackReport(Base, TimestampMixin):
    __tablename__ = "feedback_reports"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("emails.id"))
    reported_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    report_type: Mapped[str] = mapped_column(String(50), default="suspicious")
    comment: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(50), default="pending")  # pending | reviewed | approved | rejected
    reviewed_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    good_catch_acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    feeds_retraining: Mapped[bool] = mapped_column(Boolean, default=True)
