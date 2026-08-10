"""Microsoft Graph OAuth2 connector for Outlook/Exchange email ingestion."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional
from urllib.parse import urlencode

import httpx
import msal
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.models import Email, EmailSource
from app.services.encryption import decrypt_value, encrypt_value


GRAPH_SCOPES = ["https://graph.microsoft.com/Mail.Read", "offline_access", "User.Read"]
GRAPH_BASE = "https://graph.microsoft.com/v1.0"


def graph_config_status(settings: Settings | None = None) -> dict[str, Any]:
    s = settings or get_settings()
    configured = bool(s.ms_graph_tenant_id and s.ms_graph_client_id and s.ms_graph_client_secret)
    return {
        "configured": configured,
        "tenant_id_set": bool(s.ms_graph_tenant_id),
        "client_id_set": bool(s.ms_graph_client_id),
        "client_secret_set": bool(s.ms_graph_client_secret),
        "redirect_uri": s.ms_graph_redirect_uri,
        "message": (
            "Microsoft Graph connector ready."
            if configured
            else "MS_GRAPH_TENANT_ID, MS_GRAPH_CLIENT_ID, and MS_GRAPH_CLIENT_SECRET must be set."
        ),
    }


def _msal_app(settings: Settings) -> msal.ConfidentialClientApplication:
    return msal.ConfidentialClientApplication(
        settings.ms_graph_client_id,
        authority=f"https://login.microsoftonline.com/{settings.ms_graph_tenant_id}",
        client_credential=settings.ms_graph_client_secret,
    )


def get_authorize_url(state: str, settings: Settings | None = None) -> str:
    s = settings or get_settings()
    status = graph_config_status(s)
    if not status["configured"]:
        raise ValueError(status["message"])
    app = _msal_app(s)
    flow = app.initiate_auth_code_flow(
        scopes=GRAPH_SCOPES,
        redirect_uri=s.ms_graph_redirect_uri,
        state=state,
    )
    if "auth_uri" not in flow:
        raise ValueError("Failed to initiate OAuth flow")
    return flow["auth_uri"]


async def exchange_code_for_tokens(
    code: str,
    state: str,
    stored_flow: dict[str, Any],
    settings: Settings | None = None,
) -> dict[str, Any]:
    s = settings or get_settings()
    app = _msal_app(s)
    result = app.acquire_token_by_auth_code_flow(stored_flow, {"code": code, "state": state})
    if "error" in result:
        raise ValueError(result.get("error_description", result["error"]))
    return {
        "access_token": encrypt_value(result["access_token"]),
        "refresh_token": encrypt_value(result.get("refresh_token", "")),
        "expires_at": (datetime.now(timezone.utc) + timedelta(seconds=result.get("expires_in", 3600))).isoformat(),
        "scope": result.get("scope", ""),
        "account": result.get("id_token_claims", {}).get("preferred_username"),
    }


def _get_access_token(config: dict[str, Any], settings: Settings) -> str:
    expires_at = config.get("expires_at")
    if expires_at:
        exp = datetime.fromisoformat(expires_at)
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) < exp - timedelta(minutes=5):
            return decrypt_value(config["access_token"])

    refresh = config.get("refresh_token")
    if not refresh:
        raise ValueError("No refresh token available — reconnect Outlook.")

    app = _msal_app(settings)
    result = app.acquire_token_by_refresh_token(decrypt_value(refresh), scopes=GRAPH_SCOPES)
    if "error" in result:
        raise ValueError(result.get("error_description", "Token refresh failed"))
    config["access_token"] = encrypt_value(result["access_token"])
    if result.get("refresh_token"):
        config["refresh_token"] = encrypt_value(result["refresh_token"])
    config["expires_at"] = (
        datetime.now(timezone.utc) + timedelta(seconds=result.get("expires_in", 3600))
    ).isoformat()
    return result["access_token"]


async def fetch_recent_messages(
    config: dict[str, Any],
    settings: Settings | None = None,
    top: int = 25,
) -> list[dict[str, Any]]:
    s = settings or get_settings()
    token = _get_access_token(config, s)
    headers = {"Authorization": f"Bearer {token}"}
    url = f"{GRAPH_BASE}/me/messages?$top={top}&$select=id,subject,from,receivedDateTime,bodyPreview,body"
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, headers=headers)
        resp.raise_for_status()
        return resp.json().get("value", [])


async def sync_email_source(db: AsyncSession, source: EmailSource) -> dict[str, Any]:
    settings = get_settings()
    status = graph_config_status(settings)
    if not status["configured"]:
        source.sync_status = "unconfigured"
        return {"synced": 0, "status": "unconfigured", "message": status["message"]}

    if source.source_type != "graph":
        source.sync_status = "unsupported"
        return {"synced": 0, "status": "unsupported"}

    source.sync_status = "syncing"
    await db.flush()

    try:
        config = dict(source.config or {})
        messages = await fetch_recent_messages(config, settings)
        source.config = config  # may contain refreshed tokens
        synced = 0

        for msg in messages:
            message_id = msg.get("id")
            existing = await db.execute(
                select(Email).where(
                    Email.organization_id == source.organization_id,
                    Email.message_id == message_id,
                )
            )
            if existing.scalar_one_or_none():
                continue

            sender = (msg.get("from") or {}).get("emailAddress", {}).get("address")
            body = (msg.get("body") or {}).get("content") or msg.get("bodyPreview") or ""
            received_raw = msg.get("receivedDateTime")
            received_at = (
                datetime.fromisoformat(received_raw.replace("Z", "+00:00"))
                if received_raw
                else datetime.now(timezone.utc)
            )

            db.add(
                Email(
                    id=uuid.uuid4(),
                    organization_id=source.organization_id,
                    branch_id=source.branch_id,
                    source_id=source.id,
                    message_id=message_id,
                    subject=msg.get("subject"),
                    sender=sender,
                    body_text=body[:10000] if body else None,
                    headers={"source": "microsoft_graph"},
                    received_at=received_at,
                    status="ingested",
                )
            )
            synced += 1

        source.last_sync_at = datetime.now(timezone.utc)
        source.sync_status = "idle"
        await db.flush()
        return {"synced": synced, "status": "idle", "message": f"Synced {synced} new messages."}
    except Exception as exc:
        source.sync_status = "error"
        await db.flush()
        return {"synced": 0, "status": "error", "message": str(exc)}


# In-memory OAuth flow cache (state -> flow dict)
_oauth_flows: dict[str, dict[str, Any]] = {}


def store_oauth_flow(state: str, flow: dict[str, Any]) -> None:
    _oauth_flows[state] = flow


def pop_oauth_flow(state: str) -> Optional[dict[str, Any]]:
    return _oauth_flows.pop(state, None)


def create_oauth_flow(state: str, settings: Settings | None = None) -> tuple[str, dict[str, Any]]:
    s = settings or get_settings()
    app = _msal_app(s)
    flow = app.initiate_auth_code_flow(
        scopes=GRAPH_SCOPES,
        redirect_uri=s.ms_graph_redirect_uri,
        state=state,
    )
    if "auth_uri" not in flow:
        raise ValueError("Failed to initiate OAuth flow")
    store_oauth_flow(state, flow)
    return flow["auth_uri"], flow
