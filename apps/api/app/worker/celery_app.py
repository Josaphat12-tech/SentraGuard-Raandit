from celery import Celery

from app.config import get_settings

settings = get_settings()

celery_app = Celery(
    "sentraguard",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    beat_schedule={
        "drift-detection-daily": {
            "task": "app.worker.tasks.run_drift_detection",
            "schedule": 86400.0,
        },
        "retraining-check-weekly": {
            "task": "app.worker.tasks.check_retraining_queue",
            "schedule": 604800.0,
        },
    },
)

celery_app.autodiscover_tasks(["app.worker"])
