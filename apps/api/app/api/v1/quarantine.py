import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import require_permission
from app.database import get_db
from app.models import Detection, Email, QuarantineAction, User
from app.schemas.common import DetectionResponse
from app.services.audit import write_audit_log

router = APIRouter(prefix="/quarantine", tags=["quarantine"])


@router.post("/{email_id}/release")
async def release_from_quarantine(
    email_id: uuid.UUID,
    reason: str,
    current_user: User = Depends(require_permission("quarantine:manage")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(select(Email).where(Email.id == email_id))
    email = result.scalar_one_or_none()
    if not email:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Email not found")

    detection_result = await db.execute(
        select(Detection)
        .where(Detection.email_id == email_id)
        .order_by(Detection.created_at.desc())
        .limit(1)
    )
    detection = detection_result.scalar_one_or_none()
    if not detection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No detection for this email")

    email.status = "processed"
    action = QuarantineAction(
        id=uuid.uuid4(),
        email_id=email_id,
        detection_id=detection.id,
        action="release",
        reason=reason,
        performed_by=current_user.id,
        auto_action=False,
    )
    db.add(action)
    await write_audit_log(
        db,
        action="quarantine_release",
        resource_type="email",
        resource_id=str(email_id),
        user_id=current_user.id,
        organization_id=current_user.organization_id,
        after_state={"status": "released", "reason": reason},
    )
    return {"message": "Email released from quarantine", "email_id": str(email_id)}


@router.get("/list", response_model=list[DetectionResponse])
async def list_quarantined(
    current_user: User = Depends(require_permission("quarantine:read")),
    db: AsyncSession = Depends(get_db),
) -> list[Detection]:
    result = await db.execute(
        select(Detection)
        .join(Email, Detection.email_id == Email.id)
        .where(
            Email.organization_id == current_user.organization_id,
            Email.status == "quarantined",
            Detection.risk_level.in_(["high", "critical"]),
        )
        .order_by(Detection.created_at.desc())
        .limit(100)
    )
    return list(result.scalars().all())
