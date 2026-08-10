# SentraGuard — Setup Guide

Complete setup instructions for local development and first-time deployment.

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Docker | 24+ | Run all services in containers |
| Docker Compose | v2+ | Orchestrate the stack |
| Git | 2.x | Clone and version control |
| Bash | 4+ | Run `./run.sh` |

Optional (local dev without Docker):

- Python 3.12+
- Node.js 20+
- npm 10+

## 1. Clone the repository

```bash
git clone https://github.com/Josaphat12-tech/SentraGuard-Raandit.git
cd SentraGuard-Raandit
```

## 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and change at minimum:

- `POSTGRES_PASSWORD`
- `MINIO_ROOT_PASSWORD` / `AWS_SECRET_ACCESS_KEY`
- `SECRET_KEY` (32+ random characters)
- `ENCRYPTION_KEY` (Fernet key)
- `NEXTAUTH_SECRET`

**Never commit `.env` to Git.** It is listed in `.gitignore`.

## 3. Start the stack

```bash
chmod +x run.sh
./run.sh --dev --migrate --seeds
```

This will:

1. Detect your LAN IP for phone/tablet access
2. Start Postgres, Redis, MinIO, MLflow, API, Celery, and Web
3. Run Alembic migrations
4. Seed demo org, branches, users, sample emails, and training content

## 4. Verify services

```bash
./run.sh --status
```

| Service | Default URL |
|---------|-------------|
| Web UI | http://localhost:3001 |
| API | http://localhost:8020 |
| Swagger docs | http://localhost:8020/docs |
| MLflow | http://localhost:5001 |
| MinIO console | http://localhost:9101 |

## 5. Sign in

Open http://localhost:3001/login and use:

- **Email:** `admin@raanditenterprise.ss`
- **Password:** `Admin@2026!`

See [DEMO_ACCOUNTS.md](./DEMO_ACCOUNTS.md) for all seeded roles.

## 6. LAN / mobile access

From another device on the same Wi‑Fi:

1. Run `./run.sh --status` and note the LAN IP (e.g. `10.42.0.1`)
2. Open `http://<LAN-IP>:3001` on the phone
3. The frontend auto-resolves the API to the same host

If CORS blocks requests, add your LAN origin to `CORS_ORIGINS` in `.env`:

```env
CORS_ORIGINS=http://localhost:3001,http://localhost:8020,http://10.42.0.1:3001,http://10.42.0.1:8020
```

## run.sh reference

| Flag | Description |
|------|-------------|
| `--dev` | Development mode (hot reload) |
| `--prod --build` | Production build with nginx |
| `--migrate` | Run Alembic migrations |
| `--seeds` | Run seed script |
| `--stop` | Stop all containers |
| `--restart` | Restart last used mode |
| `--logs -f api` | Follow service logs |
| `--status` | Health + URLs |
| `--help` | Full help |

## Port isolation

SentraGuard uses dedicated host ports so it does not clash with other projects (e.g. `atn-resort-*`):

| Service | Host port |
|---------|-----------|
| Web | 3001 |
| API | 8020 |
| Postgres | 5443 |
| Redis | 6390 |
| MinIO API | 9100 |
| MinIO console | 9101 |
| MLflow | 5001 |

## Troubleshooting

### API unhealthy / login fails

```bash
./run.sh --logs api
docker exec sentraguard-api alembic upgrade head
docker exec sentraguard-api python scripts/seed.py
```

### Reset database (destructive)

```bash
./run.sh --stop
docker volume rm sentraguard_postgres_data 2>/dev/null || true
./run.sh --dev --migrate --seeds
```

### Slow page navigation (dev mode)

First visit to each dashboard page compiles on demand. After prefetch/warm-up, navigation is faster. For production-like speed:

```bash
./run.sh --prod --build
```
