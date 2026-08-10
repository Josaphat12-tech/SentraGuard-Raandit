import uuid
from typing import Any, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, require_permission
from app.database import get_db
from app.models import Detection, Email, FeedbackReport, QuarantineAction, User
from app.schemas.common import DetectionResponse, EmailResponse, FeedbackCreate, FeedbackResponse
from app.services.audit import write_audit_log
from app.services.detection import run_detection_pipeline
from app.services.email_ingestion import ingest_eml_upload, ingest_manual_email
from app.worker.tasks import process_email_task

router = APIRouter(prefix="/emails", tags=["emails"])


@router.get("", response_model=list[EmailResponse])
async def list_emails(
    status_filter: Optional[str] = None,
    limit: int = 50,
    current_user: User = Depends(require_permission("emails:read")),
    db: AsyncSession = Depends(get_db),
) -> list[Email]:
    query = select(Email).where(
        Email.organization_id == current_user.organization_id,
        Email.deleted_at.is_(None),
    )
    if status_filter:
        query = query.where(Email.status == status_filter)
    if "super_admin" not in [r.slug for r in current_user.roles]:
        if current_user.branch_id:
            query = query.where(Email.branch_id == current_user.branch_id)
    query = query.order_by(Email.created_at.desc()).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


@router.get("/{email_id}", response_model=EmailResponse)
async def get_email(
    email_id: uuid.UUID,
    current_user: User = Depends(require_permission("emails:read")),
    db: AsyncSession = Depends(get_db),
) -> Email:
    result = await db.execute(
        select(Email).where(
            Email.id == email_id,
            Email.organization_id == current_user.organization_id,
            Email.deleted_at.is_(None),
        )
    )
    email = result.scalar_one_or_none()
    if not email:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Email not found")
    return email


@router.get("/{email_id}/detection", response_model=DetectionResponse)
async def get_detection(
    email_id: uuid.UUID,
    current_user: User = Depends(require_permission("detections:read")),
    db: AsyncSession = Depends(get_db),
) -> Detection:
    result = await db.execute(
        select(Detection)
        .join(Email, Detection.email_id == Email.id)
        .where(
            Detection.email_id == email_id,
            Email.organization_id == current_user.organization_id,
        )
        .order_by(Detection.created_at.desc())
    )
    detection = result.scalar_one_or_none()
    if not detection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Detection not found")
    return detection


@router.post("/upload")
async def upload_eml(
    file: UploadFile = File(...),
    current_user: User = Depends(require_permission("emails:create")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    content = await file.read()
    email = await ingest_eml_upload(
        db,
        content=content,
        filename=file.filename or "upload.eml",
        organization_id=current_user.organization_id,
        branch_id=current_user.branch_id,
        user_id=current_user.id,
    )
    process_email_task.delay(str(email.id))
    return {"id": str(email.id), "status": "ingested", "message": "Email queued for analysis"}


@router.post("/ingest/manual")
async def ingest_manual(
    subject: str,
    sender: str,
    body: str,
    current_user: User = Depends(require_permission("emails:create")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    email = await ingest_manual_email(
        db,
        subject=subject,
        sender=sender,
        body=body,
        organization_id=current_user.organization_id,
        branch_id=current_user.branch_id,
        user_id=current_user.id,
    )
    process_email_task.delay(str(email.id))
    return {"id": str(email.id), "status": "ingested"}


@router.post("/{email_id}/report", response_model=FeedbackResponse)
async def report_email(
    email_id: uuid.UUID,
    body: FeedbackCreate,
    current_user: User = Depends(require_permission("feedback:create")),
    db: AsyncSession = Depends(get_db),
) -> FeedbackReport:
    result = await db.execute(select(Email).where(Email.id == email_id))
    email = result.scalar_one_or_none()
    if not email:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Email not found")

    report = FeedbackReport(
        id=uuid.uuid4(),
        email_id=email_id,
        reported_by=current_user.id,
        report_type=body.report_type,
        comment=body.comment,
        status="pending",
        good_catch_acknowledged=True,
    )
    current_user.good_catch_count += 1
    db.add(report)

    await write_audit_log(
        db,
        action="report_suspicious",
        resource_type="email",
        resource_id=str(email_id),
        user_id=current_user.id,
        organization_id=current_user.organization_id,
    )
    await db.flush()
    await db.refresh(report)
    return report
