# Deployment Guide

## Docker (recommended)

### Development

```bash
cp .env.example .env
./run.sh --dev --migrate --seeds
```

### Production-oriented

```bash
./run.sh --prod --build --migrate
```

Production compose uses the Next.js standalone build and nginx reverse proxy (port `8080` by default).

## Container map

| Container | Image / build | Role |
|-----------|---------------|------|
| sentraguard-postgres | pgvector/pgvector:pg16 | Primary database |
| sentraguard-redis | redis:7-alpine | Cache, Celery broker, WS pub/sub |
| sentraguard-minio | minio/minio | Datasets, model artifacts |
| sentraguard-mlflow | ghcr.io/mlflow/mlflow | Experiment tracking |
| sentraguard-api | apps/api/Dockerfile | FastAPI |
| sentraguard-celery-worker | same as API | Email processing, training |
| sentraguard-celery-beat | same as API | Scheduled drift detection |
| sentraguard-web | apps/web/Dockerfile | Next.js frontend |

## Environment checklist (production)

- [ ] Strong `SECRET_KEY`, `POSTGRES_PASSWORD`, MinIO credentials
- [ ] `CORS_ORIGINS` set to your real domain(s)
- [ ] `NEXT_PUBLIC_API_URL` / TLS termination configured
- [ ] Microsoft Graph credentials if using Outlook sync
- [ ] SMTP settings for notifications
- [ ] Remove or disable demo seed users
- [ ] Backups for Postgres volume and MinIO buckets

## Migrations

```bash
docker exec sentraguard-api alembic upgrade head
```

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs on push to `main` / `develop`:

- Backend lint (ruff) + pytest
- Frontend `npm ci && npm run build`
- Docker API image build

## Health checks

```bash
curl http://localhost:8020/health
./run.sh --status
```
