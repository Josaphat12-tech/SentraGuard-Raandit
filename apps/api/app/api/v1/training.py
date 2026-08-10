"""Training module completion with durable progress tracking."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, require_permission
from app.database import get_db
from app.models import AuditLog, TrainingContent, User
from app.services.audit import write_audit_log

router = APIRouter(prefix="/training", tags=["training"])


class TrainingModuleResponse(BaseModel):
    id: uuid.UUID
    title: str
    slug: str
    content_type: str
    content: dict[str, Any]
    duration_minutes: int
    difficulty: str
    tags: list[str]
    completed: bool = False

    model_config = {"from_attributes": True}


@router.get("/modules", response_model=list[TrainingModuleResponse])
async def list_training_modules(
    current_user: User = Depends(require_permission("training:read")),
    db: AsyncSession = Depends(get_db),
) -> list[TrainingModuleResponse]:
    result = await db.execute(
        select(TrainingContent).where(
            TrainingContent.organization_id == current_user.organization_id,
            TrainingContent.is_published.is_(True),
            TrainingContent.deleted_at.is_(None),
        )
    )
    modules = list(result.scalars().all())

    completed_result = await db.execute(
        select(AuditLog.resource_id).where(
            AuditLog.user_id == current_user.id,
            AuditLog.action == "training_complete",
            AuditLog.resource_type == "training_module",
        )
    )
    completed_ids = {row[0] for row in completed_result.all() if row[0]}

    return [
        TrainingModuleResponse(
            id=m.id,
            title=m.title,
            slug=m.slug,
            content_type=m.content_type,
            content=m.content or {},
            duration_minutes=m.duration_minutes,
            difficulty=m.difficulty,
            tags=m.tags or [],
            completed=str(m.id) in completed_ids,
        )
        for m in modules
    ]


@router.post("/modules/{module_id}/complete")
async def complete_training_module(
    module_id: uuid.UUID,
    current_user: User = Depends(require_permission("training:read")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(TrainingContent).where(
            TrainingContent.id == module_id,
            TrainingContent.organization_id == current_user.organization_id,
        )
    )
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Module not found")

    existing = await db.execute(
        select(func.count(AuditLog.id)).where(
            AuditLog.user_id == current_user.id,
            AuditLog.action == "training_complete",
            AuditLog.resource_type == "training_module",
            AuditLog.resource_id == str(module_id),
        )
    )
    already = (existing.scalar() or 0) > 0
    if already:
        return {
            "message": f"Already completed: {module.title}",
            "safety_score": current_user.safety_score,
            "already_completed": True,
        }

    before = current_user.safety_score
    current_user.safety_score = min(150, current_user.safety_score + 5)
    await write_audit_log(
        db,
        action="training_complete",
        resource_type="training_module",
        resource_id=str(module_id),
        user_id=current_user.id,
        organization_id=current_user.organization_id,
        before_state={"safety_score": before},
        after_state={"safety_score": current_user.safety_score, "module": module.title},
    )
    await db.flush()
    return {
        "message": f"Completed: {module.title}. Your safety score increased!",
        "safety_score": current_user.safety_score,
        "already_completed": False,
    }
