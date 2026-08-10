import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.deps import require_permission
from app.database import get_db
from app.models import EmailSource, User
from app.schemas.common import (
    GraphStatusResponse,
    IntegrationCreateRequest,
    IntegrationSourceResponse,
)
from app.services.graph_integration import (
    create_oauth_flow,
    exchange_code_for_tokens,
    graph_config_status,
    pop_oauth_flow,
)
from app.worker.tasks import sync_graph_source_task

router = APIRouter(prefix="/integrations", tags=["integrations"])


def _source_summary(source: EmailSource) -> dict[str, Any]:
    config = source.config or {}
    return {
        "connected": bool(config.get("access_token")),
        "account": config.get("account"),
        "expires_at": config.get("expires_at"),
    }


@router.get("/status", response_model=GraphStatusResponse)
async def integration_status(
    current_user: User = Depends(require_permission("integrations:manage")),
) -> dict[str, Any]:
    return graph_config_status()


@router.get("", response_model=list[IntegrationSourceResponse])
async def list_integrations(
    current_user: User = Depends(require_permission("integrations:manage")),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    result = await db.execute(
        select(EmailSource).where(EmailSource.organization_id == current_user.organization_id)
    )
    sources = list(result.scalars().all())
    return [
        {
            "id": s.id,
            "name": s.name,
            "source_type": s.source_type,
            "is_active": s.is_active,
            "last_sync_at": s.last_sync_at,
            "sync_status": s.sync_status,
            "config_summary": _source_summary(s),
            "created_at": s.created_at,
        }
        for s in sources
    ]


@router.post("", response_model=IntegrationSourceResponse)
async def create_integration(
    body: IntegrationCreateRequest,
    current_user: User = Depends(require_permission("integrations:manage")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    status_info = graph_config_status()
    if not status_info["configured"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=status_info["message"],
        )

    source = EmailSource(
        id=uuid.uuid4(),
        organization_id=current_user.organization_id,
        branch_id=body.branch_id,
        name=body.name,
        source_type="graph",
        config={},
        sync_status="pending_auth",
    )
    db.add(source)
    await db.flush()
    await db.refresh(source)
    return {
        "id": source.id,
        "name": source.name,
        "source_type": source.source_type,
        "is_active": source.is_active,
        "last_sync_at": source.last_sync_at,
        "sync_status": source.sync_status,
        "config_summary": _source_summary(source),
        "created_at": source.created_at,
    }


@router.get("/graph/authorize")
async def graph_authorize(
    source_id: uuid.UUID = Query(...),
    current_user: User = Depends(require_permission("integrations:manage")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    status_info = graph_config_status()
    if not status_info["configured"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=status_info["message"],
        )

    result = await db.execute(
        select(EmailSource).where(
            EmailSource.id == source_id,
            EmailSource.organization_id == current_user.organization_id,
        )
    )
    source = result.scalar_one_or_none()
    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Integration not found")

    state = f"{source_id}:{current_user.id}"
    auth_url, _ = create_oauth_flow(state)
    return {"authorize_url": auth_url, "state": state}


@router.get("/graph/callback")
async def graph_callback(
    code: str = Query(...),
    state: str = Query(...),
    db: AsyncSession = Depends(get_db),
) -> RedirectResponse:
    settings = get_settings()
    frontend = settings.cors_origins_list[0] if settings.cors_origins_list else "http://localhost:3001"

    flow = pop_oauth_flow(state)
    if not flow:
        return RedirectResponse(f"{frontend}/dashboard/integrations?error=oauth_expired")

    try:
        source_id_str = state.split(":")[0]
        source_id = uuid.UUID(source_id_str)
        tokens = await exchange_code_for_tokens(code, state, flow)

        result = await db.execute(select(EmailSource).where(EmailSource.id == source_id))
        source = result.scalar_one_or_none()
        if not source:
            return RedirectResponse(f"{frontend}/dashboard/integrations?error=source_not_found")

        source.config = {**(source.config or {}), **tokens}
        source.sync_status = "idle"
        await db.commit()
        return RedirectResponse(f"{frontend}/dashboard/integrations?connected=1")
    except Exception:
        return RedirectResponse(f"{frontend}/dashboard/integrations?error=oauth_failed")


@router.post("/{source_id}/sync")
async def trigger_sync(
    source_id: uuid.UUID,
    current_user: User = Depends(require_permission("integrations:manage")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    result = await db.execute(
        select(EmailSource).where(
            EmailSource.id == source_id,
            EmailSource.organization_id == current_user.organization_id,
        )
    )
    source = result.scalar_one_or_none()
    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Integration not found")

    sync_graph_source_task.delay(str(source_id))
    return {"message": "Sync queued", "source_id": str(source_id)}


@router.delete("/{source_id}")
async def delete_integration(
    source_id: uuid.UUID,
    current_user: User = Depends(require_permission("integrations:manage")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    result = await db.execute(
        select(EmailSource).where(
            EmailSource.id == source_id,
            EmailSource.organization_id == current_user.organization_id,
        )
    )
    source = result.scalar_one_or_none()
    if not source:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Integration not found")
    await db.delete(source)
    return {"message": "Integration removed"}
