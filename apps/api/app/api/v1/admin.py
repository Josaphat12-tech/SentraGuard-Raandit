from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, require_permission
from app.database import get_db
from app.models import AuditLog, Branch, Detection, Email, FeedbackReport, RolloutConfig, TrainingContent, User
from app.schemas.common import ImpactMetricResponse

router = APIRouter(prefix="/admin", tags=["admin"])


class RolloutBranchResponse(BaseModel):
    id: UUID
    branch_id: UUID
    branch_name: str
    branch_code: str
    stage: str
    feature_flags: dict[str, Any]
    adoption_metrics: dict[str, Any]


@router.get("/impact", response_model=ImpactMetricResponse)
async def get_impact_metrics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ImpactMetricResponse:
    org_id = current_user.organization_id

    detections_result = await db.execute(
        select(func.count(Detection.id))
        .select_from(Detection)
        .join(Email, Detection.email_id == Email.id)
        .where(
            Email.organization_id == org_id,
            Detection.classification.in_(["fraud", "phishing", "spam"]),
        )
    )
    total_detections = detections_result.scalar() or 0

    quarantine_result = await db.execute(
        select(func.count(Detection.id))
        .select_from(Detection)
        .join(Email, Detection.email_id == Email.id)
        .where(
            Email.organization_id == org_id,
            Detection.risk_level.in_(["high", "critical"]),
        )
    )
    quarantined = quarantine_result.scalar() or 0

    good_catches_result = await db.execute(
        select(func.count(FeedbackReport.id))
        .select_from(FeedbackReport)
        .join(Email, FeedbackReport.email_id == Email.id)
        .where(
            Email.organization_id == org_id,
            FeedbackReport.good_catch_acknowledged.is_(True),
        )
    )
    good_catches = good_catches_result.scalar() or 0

    staff_result = await db.execute(
        select(func.count(User.id)).where(
            User.organization_id == org_id,
            User.deleted_at.is_(None),
            User.is_active.is_(True),
        )
    )
    staff_count = max(staff_result.scalar() or 1, 1)

    modules_result = await db.execute(
        select(func.count(TrainingContent.id)).where(
            TrainingContent.organization_id == org_id,
            TrainingContent.is_published.is_(True),
            TrainingContent.deleted_at.is_(None),
        )
    )
    published_modules = modules_result.scalar() or 0

    pair_rows = await db.execute(
        select(AuditLog.user_id, AuditLog.resource_id)
        .where(
            AuditLog.organization_id == org_id,
            AuditLog.action == "training_complete",
            AuditLog.resource_type == "training_module",
        )
        .distinct()
    )
    completion_pairs = len(pair_rows.all())

    expected = max(staff_count * max(published_modules, 1), 1)
    training_completion = (
        round(min(100.0, (completion_pairs / expected) * 100), 1) if published_modules else 0.0
    )

    avg_safety = await db.execute(
        select(func.avg(User.safety_score)).where(
            User.organization_id == org_id,
            User.deleted_at.is_(None),
        )
    )
    avg_score = float(avg_safety.scalar() or 100)

    # Net-Easy from report engagement + safety (1–5 scale)
    engagement = min(1.0, good_catches / max(staff_count * 2, 1))
    net_easy = round(3.5 + engagement * 1.2 + min(0.3, (avg_score - 100) * 0.03), 1)
    net_easy = max(1.0, min(5.0, net_easy))

    return ImpactMetricResponse(
        fraud_stopped_this_month=quarantined,
        total_detections=total_detections,
        quarantine_rate=round(quarantined / max(total_detections, 1) * 100, 1),
        good_catches=good_catches,
        training_completion_rate=training_completion,
        net_easy_score=net_easy,
    )


@router.get("/rollout", response_model=list[RolloutBranchResponse])
async def list_rollout_configs(
    current_user: User = Depends(require_permission("rollout:read")),
    db: AsyncSession = Depends(get_db),
) -> list[RolloutBranchResponse]:
    result = await db.execute(
        select(RolloutConfig, Branch)
        .join(Branch, RolloutConfig.branch_id == Branch.id)
        .where(RolloutConfig.organization_id == current_user.organization_id)
    )
    rows = result.all()
    return [
        RolloutBranchResponse(
            id=cfg.id,
            branch_id=cfg.branch_id,
            branch_name=branch.name,
            branch_code=branch.code,
            stage=cfg.stage,
            feature_flags=cfg.feature_flags or {},
            adoption_metrics=cfg.adoption_metrics or {},
        )
        for cfg, branch in rows
    ]


@router.get("/leaderboard")
async def reporter_leaderboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    result = await db.execute(
        select(User.full_name, User.good_catch_count, User.safety_score)
        .where(
            User.organization_id == current_user.organization_id,
            User.good_catch_count > 0,
        )
        .order_by(User.good_catch_count.desc())
        .limit(10)
    )
    return [
        {"full_name": row[0], "good_catch_count": row[1], "safety_score": row[2]}
        for row in result.all()
    ]


@router.get("/branches", response_model=list[dict[str, Any]])
async def list_branches(
    current_user: User = Depends(require_permission("branches:read")),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    result = await db.execute(
        select(Branch).where(
            Branch.organization_id == current_user.organization_id,
            Branch.deleted_at.is_(None),
        )
    )
    return [
        {
            "id": str(b.id),
            "name": b.name,
            "code": b.code,
            "location": b.location,
            "ml_mode": b.ml_mode,
            "rollout_stage": b.rollout_stage,
            "is_active": b.is_active,
        }
        for b in result.scalars().all()
    ]
