import sys
import uuid
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import require_permission
from app.database import get_db
from app.models import Dataset, DatasetVersion, DriftReport, ModelVersion, TrainingRun, User
from app.schemas.common import (
    DatasetCreate,
    DatasetResponse,
    DatasetVersionResponse,
    DriftReportResponse,
    EDAStatsResponse,
    EvaluationResponse,
    ModelCompareResponse,
    ModelPromoteRequest,
    ModelStageRequest,
    ModelVersionResponse,
    TrainingRunCreate,
    TrainingRunResponse,
)
from app.services.audit import write_audit_log
from app.services.mlops_analytics import compare_models, compute_drift_report, compute_eda_stats
from app.worker.tasks import run_training_task

router = APIRouter(prefix="/mlops", tags=["mlops"])

ML_ROOT = Path(__file__).resolve().parents[3]
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))


@router.get("/datasets", response_model=list[DatasetResponse])
async def list_datasets(
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> list[Dataset]:
    result = await db.execute(
        select(Dataset).where(
            Dataset.organization_id == current_user.organization_id,
            Dataset.deleted_at.is_(None),
        )
    )
    return list(result.scalars().all())


@router.post("/datasets", response_model=DatasetResponse)
async def create_dataset(
    body: DatasetCreate,
    current_user: User = Depends(require_permission("mlops:manage")),
    db: AsyncSession = Depends(get_db),
) -> Dataset:
    dataset = Dataset(
        id=uuid.uuid4(),
        organization_id=current_user.organization_id,
        name=body.name,
        description=body.description,
        tags=body.tags,
    )
    db.add(dataset)
    await db.flush()
    await db.refresh(dataset)
    return dataset


@router.get("/datasets/{dataset_id}/versions", response_model=list[DatasetVersionResponse])
async def list_dataset_versions(
    dataset_id: uuid.UUID,
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> list[DatasetVersion]:
    ds = await db.execute(
        select(Dataset).where(
            Dataset.id == dataset_id,
            Dataset.organization_id == current_user.organization_id,
        )
    )
    if not ds.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found")
    result = await db.execute(
        select(DatasetVersion)
        .where(DatasetVersion.dataset_id == dataset_id)
        .order_by(DatasetVersion.version_number.desc())
    )
    return list(result.scalars().all())


@router.get("/dataset-versions/{version_id}/eda", response_model=EDAStatsResponse)
async def get_dataset_eda(
    version_id: uuid.UUID,
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(DatasetVersion, Dataset)
        .join(Dataset, Dataset.id == DatasetVersion.dataset_id)
        .where(
            DatasetVersion.id == version_id,
            Dataset.organization_id == current_user.organization_id,
        )
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset version not found")
    version, _ = row
    return compute_eda_stats(version)


@router.post("/datasets/{dataset_id}/upload")
async def upload_dataset(
    dataset_id: uuid.UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(require_permission("mlops:manage")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    from app.config import get_settings
    from app.services.dataset_upload import parse_uploaded_dataset
    from app.services.storage import upload_bytes

    result = await db.execute(
        select(Dataset).where(
            Dataset.id == dataset_id,
            Dataset.organization_id == current_user.organization_id,
        )
    )
    dataset = result.scalar_one_or_none()
    if not dataset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found")

    try:
        content, parsed = await parse_uploaded_dataset(file)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to process upload: {exc}",
        ) from exc

    version_result = await db.execute(
        select(DatasetVersion).where(DatasetVersion.dataset_id == dataset_id)
    )
    existing_versions = list(version_result.scalars().all())
    version_number = len(existing_versions) + 1

    safe_name = parsed.filename or f"upload.{parsed.format}"
    storage_path = f"datasets/{dataset_id}/v{version_number}/{safe_name}"
    settings = get_settings()
    try:
        upload_bytes(
            bucket=settings.minio_bucket_datasets,
            key=storage_path,
            data=content,
            content_type=parsed.content_type,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    version = DatasetVersion(
        id=uuid.uuid4(),
        dataset_id=dataset_id,
        version_number=version_number,
        storage_path=storage_path,
        content_hash=parsed.content_hash,
        row_count=parsed.row_count,
        class_distribution=parsed.class_distribution,
        diff_summary={"added_rows": parsed.row_count},
        metadata_={
            "filename": safe_name,
            "size_bytes": parsed.size_bytes,
            "format": parsed.format,
            "content_type": parsed.content_type,
        },
    )
    db.add(version)
    dataset.current_version_id = version.id
    await db.flush()
    return {
        "version_id": str(version.id),
        "version_number": version_number,
        "content_hash": parsed.content_hash,
        "storage_path": storage_path,
        "row_count": parsed.row_count,
        "class_distribution": parsed.class_distribution,
        "format": parsed.format,
    }


@router.post("/training-runs", response_model=TrainingRunResponse)
async def start_training(
    body: TrainingRunCreate,
    current_user: User = Depends(require_permission("mlops:train")),
    db: AsyncSession = Depends(get_db),
) -> TrainingRun:
    presets = {
        "balanced": {"max_depth": 10, "n_estimators": 100},
        "fast": {"max_depth": 5, "n_estimators": 50},
        "max_accuracy": {"max_depth": 20, "n_estimators": 200},
    }
    hyperparams = body.hyperparameters
    if body.preset and body.preset in presets:
        model_type = body.model_type
        if model_type == "logistic_regression":
            hyperparams = {"max_iter": 500, **hyperparams}
        else:
            hyperparams = {**presets[body.preset], **hyperparams}

    run = TrainingRun(
        id=uuid.uuid4(),
        organization_id=current_user.organization_id,
        dataset_version_id=body.dataset_version_id,
        model_type=body.model_type,
        model_family=body.model_family,
        hyperparameters=hyperparams,
        status="queued",
        started_by=current_user.id,
    )
    db.add(run)
    await db.flush()

    task = run_training_task.delay(str(run.id))
    run.celery_task_id = task.id
    run.status = "running"
    await db.flush()
    await db.refresh(run)
    return run


@router.get("/training-runs", response_model=list[TrainingRunResponse])
async def list_training_runs(
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> list[TrainingRun]:
    result = await db.execute(
        select(TrainingRun)
        .where(TrainingRun.organization_id == current_user.organization_id)
        .order_by(TrainingRun.created_at.desc())
        .limit(50)
    )
    return list(result.scalars().all())


@router.get("/training-runs/{run_id}", response_model=TrainingRunResponse)
async def get_training_run(
    run_id: uuid.UUID,
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> TrainingRun:
    result = await db.execute(
        select(TrainingRun).where(
            TrainingRun.id == run_id,
            TrainingRun.organization_id == current_user.organization_id,
        )
    )
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Training run not found")
    return run


@router.get("/training-runs/{run_id}/evaluation", response_model=EvaluationResponse)
async def get_training_evaluation(
    run_id: uuid.UUID,
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(TrainingRun).where(
            TrainingRun.id == run_id,
            TrainingRun.organization_id == current_user.organization_id,
        )
    )
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Training run not found")

    evaluation = (run.metrics or {}).get("evaluation", {})
    core_metrics = {k: v for k, v in (run.metrics or {}).items() if k != "evaluation"}

    return {
        "training_run_id": run.id,
        "metrics": core_metrics,
        "evaluation": evaluation,
        "status": run.status,
    }


@router.get("/models", response_model=list[ModelVersionResponse])
async def list_models(
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> list[ModelVersion]:
    result = await db.execute(
        select(ModelVersion)
        .where(ModelVersion.organization_id == current_user.organization_id)
        .order_by(ModelVersion.created_at.desc())
    )
    return list(result.scalars().all())


@router.get("/models/compare", response_model=ModelCompareResponse)
async def compare_model_versions(
    model_ids: str = Query(..., description="Comma-separated model UUIDs"),
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    ids = [uuid.UUID(x.strip()) for x in model_ids.split(",") if x.strip()]
    if len(ids) < 2:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Provide at least two model IDs")

    result = await db.execute(
        select(ModelVersion).where(
            ModelVersion.id.in_(ids),
            ModelVersion.organization_id == current_user.organization_id,
        )
    )
    models = list(result.scalars().all())
    if len(models) < 2:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Models not found")

    ordered = sorted(models, key=lambda m: ids.index(m.id))
    return compare_models(ordered[:2])


@router.get("/drift-reports", response_model=list[DriftReportResponse])
async def list_drift_reports(
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> list[DriftReport]:
    result = await db.execute(
        select(DriftReport)
        .join(ModelVersion, ModelVersion.id == DriftReport.model_version_id)
        .where(ModelVersion.organization_id == current_user.organization_id)
        .order_by(DriftReport.created_at.desc())
        .limit(20)
    )
    return list(result.scalars().all())


@router.get("/models/{model_id}/drift", response_model=DriftReportResponse)
async def get_model_drift(
    model_id: uuid.UUID,
    current_user: User = Depends(require_permission("mlops:read")),
    db: AsyncSession = Depends(get_db),
) -> DriftReport:
    result = await db.execute(
        select(DriftReport)
        .join(ModelVersion, ModelVersion.id == DriftReport.model_version_id)
        .where(
            DriftReport.model_version_id == model_id,
            ModelVersion.organization_id == current_user.organization_id,
        )
        .order_by(DriftReport.created_at.desc())
        .limit(1)
    )
    report = result.scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No drift report for this model")
    return report


@router.post("/models/{model_id}/stage")
async def update_model_stage(
    model_id: uuid.UUID,
    body: ModelStageRequest,
    current_user: User = Depends(require_permission("mlops:deploy")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    valid_stages = {"draft", "training", "evaluated", "staged", "production", "archived"}
    if body.stage not in valid_stages:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid lifecycle stage")

    result = await db.execute(
        select(ModelVersion).where(
            ModelVersion.id == model_id,
            ModelVersion.organization_id == current_user.organization_id,
        )
    )
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Model not found")

    previous = model.lifecycle_stage
    if body.stage == "production":
        prod_result = await db.execute(
            select(ModelVersion).where(
                ModelVersion.organization_id == current_user.organization_id,
                ModelVersion.lifecycle_stage == "production",
                ModelVersion.id != model_id,
            )
        )
        for prod_model in prod_result.scalars().all():
            prod_model.lifecycle_stage = "archived"

    model.lifecycle_stage = body.stage
    await write_audit_log(
        db,
        action="model_stage_change",
        resource_type="model_version",
        resource_id=str(model_id),
        user_id=current_user.id,
        organization_id=current_user.organization_id,
        before_state={"stage": previous},
        after_state={"stage": body.stage, "reason": body.reason},
    )
    return {"model_id": str(model_id), "from_stage": previous, "to_stage": body.stage}


@router.post("/models/{model_id}/promote")
async def promote_model(
    model_id: uuid.UUID,
    body: ModelPromoteRequest,
    current_user: User = Depends(require_permission("mlops:deploy")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(ModelVersion).where(
            ModelVersion.id == model_id,
            ModelVersion.organization_id == current_user.organization_id,
        )
    )
    model = result.scalar_one_or_none()
    if not model:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Model not found")

    prod_result = await db.execute(
        select(ModelVersion).where(
            ModelVersion.organization_id == current_user.organization_id,
            ModelVersion.lifecycle_stage == "production",
        )
    )
    for prod_model in prod_result.scalars().all():
        prod_model.lifecycle_stage = "archived"

    model.lifecycle_stage = "production"
    await write_audit_log(
        db,
        action="model_promote",
        resource_type="model_version",
        resource_id=str(model_id),
        user_id=current_user.id,
        organization_id=current_user.organization_id,
        after_state={"stage": "production", "reason": body.reason},
    )
    return {"message": "Model promoted to production", "model_id": str(model_id)}


@router.post("/models/{model_id}/rollback")
async def rollback_model(
    model_id: uuid.UUID,
    body: ModelPromoteRequest,
    current_user: User = Depends(require_permission("mlops:deploy")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    result = await db.execute(
        select(ModelVersion).where(
            ModelVersion.organization_id == current_user.organization_id,
            ModelVersion.lifecycle_stage == "archived",
        ).order_by(ModelVersion.updated_at.desc()).limit(1)
    )
    previous = result.scalar_one_or_none()
    if not previous:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No model to rollback to")

    current_result = await db.execute(
        select(ModelVersion).where(
            ModelVersion.organization_id == current_user.organization_id,
            ModelVersion.lifecycle_stage == "production",
        )
    )
    for current in current_result.scalars().all():
        current.lifecycle_stage = "archived"

    previous.lifecycle_stage = "production"
    await write_audit_log(
        db,
        action="model_rollback",
        resource_type="model_version",
        resource_id=str(previous.id),
        user_id=current_user.id,
        organization_id=current_user.organization_id,
        after_state={"reason": body.reason},
    )
    return {"message": "Rolled back to previous model", "model_id": str(previous.id)}
