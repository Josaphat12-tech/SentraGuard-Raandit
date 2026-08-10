"""Dataset upload validation, parsing, and metadata extraction."""

from __future__ import annotations

import csv
import hashlib
import io
import mailbox
import re
from collections import Counter
from dataclasses import dataclass, field
from email import policy
from email.parser import BytesParser
from pathlib import Path
from typing import Any, Optional

from fastapi import HTTPException, UploadFile, status

ACCEPTED_FORMATS = (".csv", ".eml", ".mbox", ".docx")
ACCEPTED_FORMATS_DISPLAY = "CSV, EML, MBOX, DOCX"

_CONTENT_TYPES: dict[str, set[str]] = {
    ".csv": {
        "text/csv",
        "application/csv",
        "text/plain",
        "application/vnd.ms-excel",
        "application/octet-stream",
    },
    ".eml": {
        "message/rfc822",
        "text/plain",
        "application/octet-stream",
    },
    ".mbox": {
        "application/mbox",
        "application/x-mbox",
        "text/plain",
        "application/octet-stream",
    },
    ".docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/octet-stream",
        "application/zip",
        "application/x-zip-compressed",
    },
}

_TEXT_KEYS = ("text", "body", "content", "message", "email", "body_text", "mail_body")
_SUBJECT_KEYS = ("subject", "title", "subj")
_SENDER_KEYS = ("sender", "from", "from_address", "email_from")
_LABEL_KEYS = ("label", "class", "category", "classification", "target", "y")

_LABEL_ALIASES = {
    "legit": "legitimate",
    "ham": "legitimate",
    "safe": "legitimate",
    "benign": "legitimate",
    "ok": "legitimate",
    "phishing": "phishing",
    "phish": "phishing",
    "fraud": "fraud",
    "scam": "fraud",
    "spam": "spam",
    "threat": "phishing",
    "malicious": "phishing",
}


@dataclass
class ParsedDataset:
    records: list[dict[str, Any]] = field(default_factory=list)
    content_hash: str = ""
    row_count: int = 0
    class_distribution: dict[str, int] = field(default_factory=dict)
    format: str = ""
    filename: str = ""
    size_bytes: int = 0
    content_type: str = ""


def _unsupported_detail(got: str) -> str:
    return (
        f"Unsupported file type ({got}). "
        f"Accepted formats: {ACCEPTED_FORMATS_DISPLAY} "
        f"({', '.join(ACCEPTED_FORMATS)})."
    )


def validate_upload_file(file: UploadFile) -> tuple[str, str]:
    """Validate extension and content-type. Returns (extension, normalized content-type)."""
    filename = file.filename or ""
    ext = Path(filename).suffix.lower()
    if ext not in ACCEPTED_FORMATS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=_unsupported_detail(ext or "unknown extension"),
        )

    raw_ct = (file.content_type or "").split(";")[0].strip().lower()
    allowed = _CONTENT_TYPES[ext]
    # Empty content-type is common for some clients; allow when extension is valid.
    if raw_ct and raw_ct not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Content-Type '{raw_ct}' does not match extension '{ext}'. "
                f"Accepted formats: {ACCEPTED_FORMATS_DISPLAY}."
            ),
        )
    return ext, raw_ct or "application/octet-stream"


def _normalize_label(value: Any) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip().lower()
    if not text:
        return None
    if text in _LABEL_ALIASES:
        return _LABEL_ALIASES[text]
    # Keep known taxonomy as-is; otherwise pass through sanitized token
    cleaned = re.sub(r"[^a-z0-9_\-]+", "_", text).strip("_")
    return cleaned or None


def _pick(row: dict[str, Any], keys: tuple[str, ...]) -> str:
    lower_map = {str(k).strip().lower(): v for k, v in row.items()}
    for key in keys:
        if key in lower_map and lower_map[key] not in (None, ""):
            return str(lower_map[key]).strip()
    return ""


def _record(
    *,
    body: str = "",
    subject: str = "",
    sender: str = "",
    label: Optional[str] = None,
    extra: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    rec: dict[str, Any] = {
        "subject": subject,
        "body": body,
        "sender": sender,
        "label": label,
    }
    if extra:
        rec["metadata"] = extra
    return rec


def _distribution_from_records(records: list[dict[str, Any]]) -> dict[str, int]:
    labels = [_normalize_label(r.get("label")) for r in records]
    labeled = [lab for lab in labels if lab]
    if labeled:
        return dict(Counter(labeled))
    return {"unlabeled": len(records)} if records else {}


def _parse_csv(content: bytes) -> list[dict[str, Any]]:
    text = content.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        # Fallback: treat non-empty lines as body text
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        return [_record(body=ln) for ln in lines]

    records: list[dict[str, Any]] = []
    for row in reader:
        if not any(str(v or "").strip() for v in row.values()):
            continue
        body = _pick(row, _TEXT_KEYS)
        subject = _pick(row, _SUBJECT_KEYS)
        sender = _pick(row, _SENDER_KEYS)
        label = _normalize_label(_pick(row, _LABEL_KEYS) or None)
        if not body and not subject:
            # Concatenate remaining cells as body
            body = " ".join(str(v).strip() for v in row.values() if v and str(v).strip())
        records.append(_record(body=body, subject=subject, sender=sender, label=label))
    return records


def _email_to_record(msg: Any) -> dict[str, Any]:
    subject = str(msg.get("subject") or "")
    sender = str(msg.get("from") or "")
    body_text = ""
    if msg.is_multipart():
        for part in msg.walk():
            if part.get_content_type() == "text/plain" and not body_text:
                try:
                    body_text = part.get_content() or ""
                except Exception:
                    payload = part.get_payload(decode=True) or b""
                    body_text = payload.decode("utf-8", errors="replace")
    else:
        try:
            body_text = msg.get_content() or ""
        except Exception:
            payload = msg.get_payload(decode=True) or b""
            body_text = payload.decode("utf-8", errors="replace") if isinstance(payload, bytes) else str(payload)

    if isinstance(body_text, bytes):
        body_text = body_text.decode("utf-8", errors="replace")

    return _record(body=str(body_text).strip(), subject=subject.strip(), sender=sender.strip())


def _parse_eml(content: bytes) -> list[dict[str, Any]]:
    msg = BytesParser(policy=policy.default).parsebytes(content)
    return [_email_to_record(msg)]


def _parse_mbox(content: bytes) -> list[dict[str, Any]]:
    # mailbox.mbox expects a filesystem path; use a temp-like BytesIO via StringIO path pattern
    # Write to an in-memory approach using mailbox.mbox with a NamedTemporaryFile alternative:
    import tempfile

    records: list[dict[str, Any]] = []
    with tempfile.NamedTemporaryFile(suffix=".mbox", delete=True) as tmp:
        tmp.write(content)
        tmp.flush()
        mbox = mailbox.mbox(tmp.name)
        try:
            for message in mbox:
                # Convert email.message.Message to policy-aware parse for body extraction
                raw = message.as_bytes()
                msg = BytesParser(policy=policy.default).parsebytes(raw)
                records.append(_email_to_record(msg))
        finally:
            mbox.close()
    return records


def _table_looks_labeled(headers: list[str]) -> bool:
    header_set = set(headers)
    has_text = bool((header_set & set(_TEXT_KEYS)) | (header_set & set(_SUBJECT_KEYS)))
    has_label = bool(header_set & set(_LABEL_KEYS))
    # Table-like corpus: either explicit label column, or multiple text-ish columns
    return has_label or (has_text and len(headers) >= 2)


def _parse_docx(content: bytes) -> list[dict[str, Any]]:
    try:
        from docx import Document
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="DOCX support requires python-docx. Install it on the API service.",
        ) from exc

    doc = Document(io.BytesIO(content))
    records: list[dict[str, Any]] = []

    for table in doc.tables:
        if len(table.rows) < 2:
            continue
        headers = [cell.text.strip().lower() for cell in table.rows[0].cells]
        if not any(headers) or not _table_looks_labeled(headers):
            continue
        for row in table.rows[1:]:
            cells = [cell.text.strip() for cell in row.cells]
            # Pad / trim to header length
            while len(cells) < len(headers):
                cells.append("")
            row_dict = {headers[i]: cells[i] for i in range(len(headers))}
            if not any(row_dict.values()):
                continue
            body = _pick(row_dict, _TEXT_KEYS)
            subject = _pick(row_dict, _SUBJECT_KEYS)
            sender = _pick(row_dict, _SENDER_KEYS)
            label = _normalize_label(_pick(row_dict, _LABEL_KEYS) or None)
            if not body and not subject:
                body = " ".join(v for v in cells if v)
            records.append(_record(body=body, subject=subject, sender=sender, label=label))

    if records:
        return records

    # Paragraph fallback: each non-empty paragraph is a document row
    for para in doc.paragraphs:
        text = (para.text or "").strip()
        if text:
            records.append(_record(body=text))

    if not records:
        # Last resort: one record for the whole document
        joined = "\n".join(
            (p.text or "").strip() for p in doc.paragraphs if (p.text or "").strip()
        )
        if joined:
            records.append(_record(body=joined))

    return records


def parse_dataset_bytes(*, content: bytes, ext: str, filename: str, content_type: str) -> ParsedDataset:
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    parsers = {
        ".csv": _parse_csv,
        ".eml": _parse_eml,
        ".mbox": _parse_mbox,
        ".docx": _parse_docx,
    }
    try:
        records = parsers[ext](content)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse {ext} file: {exc}",
        ) from exc

    if not records:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No usable text rows found in {filename or 'upload'}.",
        )

    content_hash = hashlib.sha256(content).hexdigest()
    return ParsedDataset(
        records=records,
        content_hash=content_hash,
        row_count=len(records),
        class_distribution=_distribution_from_records(records),
        format=ext.lstrip("."),
        filename=filename,
        size_bytes=len(content),
        content_type=content_type,
    )


async def parse_uploaded_dataset(file: UploadFile) -> tuple[bytes, ParsedDataset]:
    ext, content_type = validate_upload_file(file)
    content = await file.read()
    parsed = parse_dataset_bytes(
        content=content,
        ext=ext,
        filename=file.filename or f"upload{ext}",
        content_type=content_type,
    )
    return content, parsed


def records_from_bytes(content: bytes, storage_path: str) -> tuple[list[str], list[int]] | None:
    """Load texts + binary labels (0=legit, 1=threat) for training from a stored dataset."""
    from pathlib import Path

    ext = Path(storage_path).suffix.lower() or ".csv"
    if ext not in ACCEPTED_FORMATS:
        return None
    try:
        parsed = parse_dataset_bytes(
            content=content,
            ext=ext,
            filename=Path(storage_path).name,
            content_type="application/octet-stream",
        )
    except Exception:
        return None

    label_map = {
        "legitimate": 0,
        "ham": 0,
        "safe": 0,
        "spam": 1,
        "fraud": 1,
        "phishing": 1,
        "threat": 1,
        "malicious": 1,
    }
    texts: list[str] = []
    labels: list[int] = []
    for rec in parsed.records:
        body = (rec.get("body") or rec.get("text") or "").strip()
        if not body:
            continue
        subject = (rec.get("subject") or "").strip()
        text = f"{subject}\n{body}".strip() if subject else body
        raw_label = str(rec.get("label") or "legitimate").lower().strip()
        texts.append(text)
        labels.append(label_map.get(raw_label, 1 if raw_label not in ("legitimate", "ham", "safe") else 0))

    if len(texts) < 5 or len(set(labels)) < 2:
        return None
    return texts, labels
