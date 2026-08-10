"""WebSocket fan-out with Redis pub/sub so Celery workers can reach API clients."""

from __future__ import annotations

import asyncio
import json
from typing import Any

import redis
import structlog
from fastapi import WebSocket

from app.config import get_settings

logger = structlog.get_logger(__name__)
CHANNEL = "sentraguard:alerts"


class ConnectionManager:
    def __init__(self) -> None:
        self.active: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active:
            self.active.remove(websocket)

    async def broadcast(self, message: dict[str, Any]) -> None:
        dead: list[WebSocket] = []
        for connection in self.active:
            try:
                await connection.send_json(message)
            except Exception:
                dead.append(connection)
        for conn in dead:
            self.disconnect(conn)


manager = ConnectionManager()
_listener_task: asyncio.Task | None = None


def publish_event(message: dict[str, Any]) -> None:
    """Publish from any process (API or Celery) via Redis."""
    settings = get_settings()
    client = redis.from_url(settings.redis_url, decode_responses=True)
    try:
        client.publish(CHANNEL, json.dumps(message))
    finally:
        client.close()


async def broadcast_threat_alert(
    *,
    email_id: str,
    risk_level: str,
    classification: str,
    subject: str,
    plain_language: str,
) -> None:
    payload = {
        "type": "threat_alert",
        "email_id": email_id,
        "risk_level": risk_level,
        "classification": classification,
        "subject": subject,
        "message": plain_language,
    }
    publish_event(payload)
    await manager.broadcast(payload)


async def broadcast_training_progress(
    *,
    training_run_id: str,
    progress: float,
    stage: str,
    message: str,
) -> None:
    payload = {
        "type": "training_progress",
        "training_run_id": training_run_id,
        "progress": progress,
        "stage": stage,
        "message": message,
    }
    publish_event(payload)
    await manager.broadcast(payload)


async def _redis_listener() -> None:
    settings = get_settings()
    while True:
        try:
            client = redis.from_url(settings.redis_url, decode_responses=True)
            pubsub = client.pubsub()
            pubsub.subscribe(CHANNEL)
            logger.info("websocket_redis_listener_started", channel=CHANNEL)
            while True:
                message = await asyncio.to_thread(pubsub.get_message, ignore_subscribe_messages=True, timeout=1.0)
                if message and message.get("type") == "message":
                    data = json.loads(message["data"])
                    await manager.broadcast(data)
                await asyncio.sleep(0.05)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("websocket_redis_listener_error", error=str(exc))
            await asyncio.sleep(2)


def start_redis_listener() -> None:
    global _listener_task
    if _listener_task is None or _listener_task.done():
        _listener_task = asyncio.create_task(_redis_listener())


async def stop_redis_listener() -> None:
    global _listener_task
    if _listener_task and not _listener_task.done():
        _listener_task.cancel()
        try:
            await _listener_task
        except asyncio.CancelledError:
            pass
    _listener_task = None
