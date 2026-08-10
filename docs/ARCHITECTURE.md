# SentraGuard Architecture

## System Overview

SentraGuard is a monorepo SaaS platform with three application tiers:

1. **Frontend** (`apps/web`) — Next.js 14 App Router
2. **API** (`apps/api`) — FastAPI with async SQLAlchemy
3. **ML** (`apps/ml`) — Training/inference pipelines

## Infrastructure

All services run in isolated Docker containers on the `sentraguard-net` network:

- **PostgreSQL 16** with pgvector (port 5443)
- **Redis 7** (port 6390)
- **MinIO** S3-compatible storage (ports 9100/9101)
- **MLflow** experiment tracking (port 5001)
- **Celery** worker + beat for async jobs

Port mappings are configurable via `.env` to avoid conflicts with other projects.

## Data Flow

```
Email Sources (Graph/IMAP/Upload)
    → Ingestion Pipeline
    → Feature Extraction (SPF/DKIM, NLP, URLs)
    → Detection Engine (lightweight or deep-analysis)
    → Quarantine / Alert (WebSocket)
    → Feedback Loop → Retraining Queue → MLOps Studio
```

## Security

- JWT access + refresh tokens with Redis revocation
- RBAC enforced via `require_permission()` on every API route
- Immutable audit log for all sensitive actions
- Column-level encryption for email bodies (Fernet)

## Assumptions

- Microsoft Graph credentials are optional; IMAP and manual `.eml` upload work without Graph access
- Cloud ML (transformers) is feature-flagged off by default for low-resource branches
- Dataset versioning uses a custom DB table rather than DVC for simpler on-prem deployment
