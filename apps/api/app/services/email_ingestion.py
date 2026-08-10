import json
import uuid
from datetime import datetime, timezone
from email import policy
from email.parser import BytesParser
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Email


async def ingest_eml_upload(
    db: AsyncSession,
    *,
    content: bytes,
    filename: str,
    organization_id: uuid.UUID,
    branch_id: Optional[uuid.UUID],
    user_id: uuid.UUID,
) -> Email:
    msg = BytesParser(policy=policy.default).parsebytes(content)
    subject = msg.get("subject", "")
    sender = msg.get("from", "")
    body_text = ""
    body_html = ""
    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            if ctype == "text/plain" and not body_text:
                body_text = part.get_content() or ""
            elif ctype == "text/html" and not body_html:
                body_html = part.get_content() or ""
    else:
        body_text = msg.get_content() or ""

    headers = {k: v for k, v in msg.items()}
    attachments = []
    for part in msg.iter_attachments():
        attachments.append({
            "filename": part.get_filename(),
            "content_type": part.get_content_type(),
            "size": len(part.get_payload(decode=True) or b""),
        })

    email = Email(
        id=uuid.uuid4(),
        organization_id=organization_id,
        branch_id=branch_id,
        user_id=user_id,
        message_id=msg.get("message-id"),
        subject=subject,
        sender=sender,
        recipients=[msg.get("to", "")],
        body_text=body_text,
        body_html=body_html,
        headers=headers,
        attachments_meta=attachments,
        raw_storage_path=f"emails/{organization_id}/{filename}",
        received_at=datetime.now(timezone.utc),
        status="ingested",
    )
    db.add(email)
    await db.flush()
    return email


async def ingest_manual_email(
    db: AsyncSession,
    *,
    subject: str,
    sender: str,
    body: str,
    organization_id: uuid.UUID,
    branch_id: Optional[uuid.UUID],
    user_id: uuid.UUID,
) -> Email:
    email = Email(
        id=uuid.uuid4(),
        organization_id=organization_id,
        branch_id=branch_id,
        user_id=user_id,
        subject=subject,
        sender=sender,
        recipients=[],
        body_text=body,
        headers={},
        attachments_meta=[],
        received_at=datetime.now(timezone.utc),
        status="ingested",
    )
    db.add(email)
    await db.flush()
    return email
