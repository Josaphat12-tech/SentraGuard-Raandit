import re
import uuid
from typing import Any, Optional
from urllib.parse import urlparse

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Detection, Email, EmailFeature, ModelVersion


SUSPICIOUS_PHRASES = [
    "urgent wire transfer",
    "loan approved",
    "verify your account",
    "click here immediately",
    "confidential payment",
    "update your credentials",
    "act now",
    "suspended account",
    "unusual activity",
    "approve disbursement",
]

SUSPICIOUS_DOMAINS = [
    "raandit-secure.com",
    "raandlt.com",
    "micros0ft.com",
    "paypa1.com",
]


def extract_urls(text: str) -> list[str]:
    pattern = r"https?://[^\s<>\"']+"
    return re.findall(pattern, text or "")


def extract_domains(urls: list[str], sender: str) -> list[str]:
    domains: set[str] = set()
    for url in urls:
        try:
            domains.add(urlparse(url).netloc.lower())
        except Exception:
            pass
    if sender and "@" in sender:
        match = re.search(r"@([\w.-]+)", sender)
        if match:
            domains.add(match.group(1).lower())
    return list(domains)


def score_email_features(
    subject: str,
    body: str,
    sender: str,
    headers: dict,
) -> dict[str, Any]:
    text = f"{subject} {body}".lower()
    matched_phrases = [p for p in SUSPICIOUS_PHRASES if p in text]
    urls = extract_urls(body)
    domains = extract_domains(urls, sender)
    suspicious_domains = [d for d in domains if any(s in d for s in SUSPICIOUS_DOMAINS)]

    spf = headers.get("Received-SPF", "none")
    spf_result = "pass" if "pass" in str(spf).lower() else "fail"

    phrase_score = min(len(matched_phrases) * 0.15, 0.6)
    domain_score = min(len(suspicious_domains) * 0.25, 0.5)
    spf_score = 0.0 if spf_result == "pass" else 0.2
    url_score = min(len(urls) * 0.05, 0.2)

    risk_score = min(phrase_score + domain_score + spf_score + url_score, 1.0)

    return {
        "risk_score": round(risk_score, 4),
        "matched_phrases": matched_phrases,
        "suspicious_domains": suspicious_domains,
        "urls": urls,
        "domains": domains,
        "spf_result": spf_result,
        "dkim_result": "unknown",
        "dmarc_result": "unknown",
        "phrase_score": phrase_score,
        "domain_score": domain_score,
    }


def build_explanation(features: dict[str, Any], risk_score: float) -> dict[str, Any]:
    highlights = []
    for phrase in features.get("matched_phrases", []):
        highlights.append({"type": "phrase", "text": phrase, "weight": 0.15})
    for domain in features.get("suspicious_domains", []):
        highlights.append({"type": "domain", "text": domain, "weight": 0.25})
    if features.get("spf_result") == "fail":
        highlights.append({"type": "header", "text": "SPF validation failed", "weight": 0.2})

    if risk_score >= 0.75:
        risk_level = "critical"
        classification = "fraud"
    elif risk_score >= 0.5:
        risk_level = "high"
        classification = "phishing"
    elif risk_score >= 0.3:
        risk_level = "medium"
        classification = "spam"
    else:
        risk_level = "low"
        classification = "legitimate"

    plain_language = _generate_plain_language(classification, highlights, risk_score)

    return {
        "highlights": highlights,
        "risk_level": risk_level,
        "classification": classification,
        "plain_language": plain_language,
        "shap_values": {h["text"]: h["weight"] for h in highlights},
    }


def _generate_plain_language(classification: str, highlights: list, risk_score: float) -> str:
    if classification == "legitimate":
        return "This email appears legitimate. No significant fraud indicators were detected."
    reasons = [h["text"] for h in highlights[:3]]
    reason_text = ", ".join(reasons) if reasons else "multiple risk signals"
    pct = int(risk_score * 100)
    return (
        f"This email was flagged as potential {classification} ({pct}% confidence). "
        f"Key indicators: {reason_text}. Review before taking any action."
    )


async def _ml_threat_score(db: AsyncSession, text: str) -> tuple[Optional[float], Optional[uuid.UUID]]:
    """Load production model artifact and score text. Returns (prob, model_id)."""
    model_result = await db.execute(
        select(ModelVersion).where(ModelVersion.lifecycle_stage == "production").limit(1)
    )
    model_version = model_result.scalar_one_or_none()
    if not model_version or not model_version.artifact_path:
        return None, model_version.id if model_version else None

    try:
        import joblib

        from app.config import get_settings
        from app.services.storage import download_bytes

        settings = get_settings()
        raw = download_bytes(bucket=settings.minio_bucket_models, key=model_version.artifact_path)
        if not raw:
            return None, model_version.id

        import io

        bundle = joblib.load(io.BytesIO(raw))
        model = bundle["model"]
        vectorizer = bundle["vectorizer"]
        from ml.pipelines.train_lightweight import predict_threat_probability

        return predict_threat_probability(model, vectorizer, text), model_version.id
    except Exception:
        return None, model_version.id


async def run_detection_pipeline(db: AsyncSession, email_id: uuid.UUID) -> Detection:
    result = await db.execute(select(Email).where(Email.id == email_id))
    email = result.scalar_one()
    if not email:
        raise ValueError(f"Email {email_id} not found")

    features = score_email_features(
        email.subject or "",
        email.body_text or "",
        email.sender or "",
        email.headers or {},
    )

    email_feature = EmailFeature(
        id=uuid.uuid4(),
        email_id=email.id,
        spf_result=features["spf_result"],
        dkim_result=features["dkim_result"],
        dmarc_result=features["dmarc_result"],
        url_count=len(features["urls"]),
        suspicious_url_count=len(features["suspicious_domains"]),
        header_anomaly_score=features.get("phrase_score", 0),
        nlp_features={"matched_phrases": features["matched_phrases"]},
        extracted_urls=features["urls"],
        extracted_domains=features["domains"],
    )
    db.add(email_feature)

    text = f"{email.subject or ''} {email.body_text or ''}"
    ml_prob, model_id = await _ml_threat_score(db, text)

    heuristic = features["risk_score"]
    if ml_prob is not None:
        # Blend: production model 60% + heuristic rules 40%
        risk_score = round(min(1.0, 0.6 * ml_prob + 0.4 * heuristic), 4)
        model_family = "hybrid"
    else:
        risk_score = heuristic
        model_family = "lightweight"

    features["risk_score"] = risk_score
    if ml_prob is not None:
        features["ml_probability"] = round(ml_prob, 4)

    explanation = build_explanation(features, risk_score)
    if ml_prob is not None:
        explanation["ml_probability"] = round(ml_prob, 4)
        explanation["blend"] = "0.6*model + 0.4*heuristics"

    detection = Detection(
        id=uuid.uuid4(),
        email_id=email.id,
        model_version_id=model_id,
        risk_score=risk_score,
        risk_level=explanation["risk_level"],
        classification=explanation["classification"],
        confidence=risk_score,
        explanation=explanation,
        model_family=model_family,
    )
    db.add(detection)

    if explanation["risk_level"] in ("high", "critical"):
        email.status = "quarantined"
        from app.models import QuarantineAction
        quarantine = QuarantineAction(
            id=uuid.uuid4(),
            email_id=email.id,
            detection_id=detection.id,
            action="quarantine",
            reason=explanation["plain_language"],
            auto_action=True,
            threshold_used=0.5,
        )
        db.add(quarantine)
    else:
        email.status = "processed"

    await db.flush()
    return detection
