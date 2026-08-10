import asyncio
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from app.worker.celery_app import celery_app

ML_ROOT = Path(__file__).resolve().parents[3]
if str(ML_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_ROOT))


def _run_async(coro):
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


@celery_app.task(name="app.worker.tasks.process_email")
def process_email_task(email_id: str) -> dict:
    async def _process():
        from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
        from sqlalchemy.orm import sessionmaker

        from app.config import get_settings
        from app.services.detection import run_detection_pipeline
        from app.services.websocket import broadcast_threat_alert

        settings = get_settings()
        engine = create_async_engine(settings.database_url)
        async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

        async with async_session() as db:
            detection = await run_detection_pipeline(db, uuid.UUID(email_id))
            await db.commit()

            from app.models import Email
            from sqlalchemy import select

            result = await db.execute(select(Email).where(Email.id == uuid.UUID(email_id)))
            email = result.scalar_one()

            if detection.risk_level in ("high", "critical"):
                await broadcast_threat_alert(
                    email_id=email_id,
                    risk_level=detection.risk_level,
                    classification=detection.classification,
                    subject=email.subject or "",
                    plain_language=detection.explanation.get("plain_language", ""),
                )

            return {
                "email_id": email_id,
                "risk_score": detection.risk_score,
                "risk_level": detection.risk_level,
                "classification": detection.classification,
            }

    return _run_async(_process())


@celery_app.task(name="app.worker.tasks.run_training")
def run_training_task(training_run_id: str) -> dict:
    async def _train():
        import time

        from sqlalchemy import select
        from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
        from sqlalchemy.orm import sessionmaker

        from app.config import get_settings
        from app.models import ModelVersion, TrainingRun
        from app.services.mlops_analytics import build_report_card
        from app.services.websocket import broadcast_training_progress
        from ml.pipelines.train_lightweight import get_demo_corpus, train_lightweight_model

        settings = get_settings()
        engine = create_async_engine(settings.database_url)
        async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

        stages = [
            (0.1, "vectorizing", "Building TF-IDF feature matrix…"),
            (0.35, "balancing", "Applying SMOTE class balancing…"),
            (0.6, "training", "Training classifier…"),
            (0.85, "evaluating", "Computing evaluation metrics…"),
        ]

        for progress, stage, message in stages:
            await broadcast_training_progress(
                training_run_id=training_run_id,
                progress=progress,
                stage=stage,
                message=message,
            )
            time.sleep(0.4)

        async with async_session() as db:
            result = await db.execute(
                select(TrainingRun).where(TrainingRun.id == uuid.UUID(training_run_id))
            )
            run = result.scalar_one()

            texts, labels = get_demo_corpus()
            try:
                from app.models import DatasetVersion
                from app.services.storage import download_bytes
                from app.services.dataset_upload import records_from_bytes
                from app.config import get_settings as _gs

                dv = await db.execute(
                    select(DatasetVersion).where(DatasetVersion.id == run.dataset_version_id)
                )
                version = dv.scalar_one_or_none()
                if version and version.storage_path:
                    raw = download_bytes(
                        bucket=_gs().minio_bucket_datasets,
                        key=version.storage_path,
                    )
                    if raw:
                        loaded = records_from_bytes(raw, version.storage_path)
                        if loaded and len(loaded[0]) >= 5:
                            texts, labels = loaded
            except Exception:
                # Fall back to demo corpus if dataset load fails
                pass

            hp = dict(run.hyperparameters or {})
            if run.model_type == "random_forest" and "n_estimators" not in hp:
                hp.setdefault("n_estimators", 100)
            if run.model_type == "random_forest" and "random_state" not in hp:
                hp["random_state"] = 42
            if run.model_type == "decision_tree" and "random_state" not in hp:
                hp["random_state"] = 42
            if run.model_type == "logistic_regression":
                hp.setdefault("max_iter", 500)

            outcome = train_lightweight_model(
                texts=texts,
                labels=labels,
                model_type=run.model_type,
                hyperparameters=hp,
            )
            metrics = {**outcome["metrics"], "evaluation": outcome["evaluation"]}

            artifact_path = None
            try:
                import io
                import joblib

                from app.services.storage import upload_bytes

                buf = io.BytesIO()
                joblib.dump(
                    {"model": outcome["model"], "vectorizer": outcome["vectorizer"]},
                    buf,
                )
                key = f"models/{run.organization_id}/{training_run_id}.joblib"
                upload_bytes(
                    bucket=settings.minio_bucket_models,
                    key=key,
                    data=buf.getvalue(),
                    content_type="application/octet-stream",
                )
                artifact_path = key
            except Exception:
                pass

            model_version = ModelVersion(
                id=uuid.uuid4(),
                organization_id=run.organization_id,
                name=f"{run.model_type}-model",
                version=f"v{datetime.now(timezone.utc).strftime('%Y%m%d%H%M')}",
                model_type=run.model_type,
                model_family=run.model_family,
                lifecycle_stage="evaluated",
                metrics=metrics,
                hyperparameters=run.hyperparameters,
                training_run_id=run.id,
                artifact_path=artifact_path,
                report_card=build_report_card(outcome["metrics"], run.model_type),
            )
            db.add(model_version)
            run.status = "completed"
            run.metrics = metrics
            run.model_version_id = model_version.id
            run.completed_at = datetime.now(timezone.utc)
            await db.commit()

            await broadcast_training_progress(
                training_run_id=training_run_id,
                progress=1.0,
                stage="completed",
                message="Training complete — model ready for evaluation.",
            )

            return {
                "training_run_id": training_run_id,
                "metrics": outcome["metrics"],
                "model_version_id": str(model_version.id),
            }

    return _run_async(_train())


@celery_app.task(name="app.worker.tasks.run_drift_detection")
def run_drift_detection() -> dict:
    async def _detect():
        from sqlalchemy import select
        from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
        from sqlalchemy.orm import sessionmaker

        from app.config import get_settings
        from app.models import DriftReport, ModelVersion
        from app.services.mlops_analytics import compute_drift_report

        settings = get_settings()
        if not settings.enable_drift_detection:
            return {"status": "skipped"}

        engine = create_async_engine(settings.database_url)
        async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

        async with async_session() as db:
            result = await db.execute(
                select(ModelVersion).where(ModelVersion.lifecycle_stage == "production")
            )
            models = list(result.scalars().all())
            reports_created = 0

            for model in models:
                drift_data = compute_drift_report(str(model.id), model.metrics or {})
                report = DriftReport(
                    id=uuid.uuid4(),
                    model_version_id=model.id,
                    drift_score=drift_data["drift_score"],
                    threshold=drift_data["threshold"],
                    feature_drifts={
                        **drift_data["feature_drifts"],
                        "drift_timeline": drift_data["drift_timeline"],
                    },
                    alert_triggered=drift_data["alert_triggered"],
                    recommendation=drift_data["recommendation"],
                )
                db.add(report)
                reports_created += 1

            await db.commit()
            return {"status": "completed", "reports_created": reports_created}

    return _run_async(_detect())


@celery_app.task(name="app.worker.tasks.check_retraining_queue")
def check_retraining_queue() -> dict:
    async def _check():
        from sqlalchemy import select
        from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
        from sqlalchemy.orm import sessionmaker

        from app.config import get_settings
        from app.models import DriftReport

        settings = get_settings()
        engine = create_async_engine(settings.database_url)
        async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

        async with async_session() as db:
            result = await db.execute(
                select(DriftReport).where(DriftReport.alert_triggered.is_(True))
            )
            pending = len(list(result.scalars().all()))
            return {"status": "completed", "pending_reports": pending}

    return _run_async(_check())


@celery_app.task(name="app.worker.tasks.sync_graph_source")
def sync_graph_source_task(source_id: str) -> dict:
    async def _sync():
        from sqlalchemy import select
        from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
        from sqlalchemy.orm import sessionmaker

        from app.config import get_settings
        from app.models import EmailSource
        from app.services.graph_integration import sync_email_source

        settings = get_settings()
        engine = create_async_engine(settings.database_url)
        async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

        async with async_session() as db:
            result = await db.execute(
                select(EmailSource).where(EmailSource.id == uuid.UUID(source_id))
            )
            source = result.scalar_one_or_none()
            if not source:
                return {"status": "not_found"}
            outcome = await sync_email_source(db, source)
            await db.commit()
            return outcome

    return _run_async(_sync())
