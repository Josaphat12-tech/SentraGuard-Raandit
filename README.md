# SentraGuard

**AI-Driven Email Spam & Fraud Defense Platform** — built for **Raandit Enterprise**, Juba, South Sudan.

> Master's research implementation by **Jok Mayen** — Reg. No. **VU-MCB-2503-0950-EVE**  
> Victoria University, 2026

[![Repository](https://img.shields.io/badge/GitHub-SentraGuard--Raandit-181717?logo=github)](https://github.com/Josaphat12-tech/SentraGuard-Raandit)

---

## What it does

SentraGuard detects spear-phishing, fraud, and spam emails before they reach staff inboxes. It combines:

- **Explainable AI** — highlights risky phrases, domains, and headers
- **Hybrid detection** — heuristics + trained scikit-learn models (TF-IDF + Random Forest / Logistic Regression)
- **MLOps Studio** — dataset upload (CSV, EML, MBOX, DOCX), EDA, train, evaluate, deploy
- **SOC workflows** — quarantine, analyst release, Good Catch reporting
- **Rollout manager** — phased branch adoption (pilot → staged → full)
- **Training & awareness** — micro-lessons with safety score tracking
- **Real-time alerts** — WebSocket threat feed via Redis pub/sub

---

## Quick start

```bash
git clone https://github.com/Josaphat12-tech/SentraGuard-Raandit.git
cd SentraGuard-Raandit

cp .env.example .env
chmod +x run.sh
./run.sh --dev --migrate --seeds
```

Open **http://localhost:3001** → sign in with `admin@raanditenterprise.ss` / `Admin@2026!`

---

## Documentation

| Document | Description |
|----------|-------------|
| [docs/SETUP.md](./docs/SETUP.md) | Full install, LAN access, troubleshooting |
| [docs/DEMO_ACCOUNTS.md](./docs/DEMO_ACCOUNTS.md) | All seeded users and passwords |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | System design and data flow |
| [docs/API.md](./docs/API.md) | REST API overview |
| [docs/FRONTEND.md](./docs/FRONTEND.md) | Next.js app structure |
| [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) | Production deployment |
| [docs/RBAC_MATRIX.md](./docs/RBAC_MATRIX.md) | Role permissions |
| [docs/GITHUB.md](./docs/GITHUB.md) | **Push code to GitHub (step-by-step)** |

---

## Service URLs (defaults)

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3001 |
| API | http://localhost:8020 |
| API Docs (Swagger) | http://localhost:8020/docs |
| MLflow | http://localhost:5001 |
| MinIO Console | http://localhost:9101 |
| PostgreSQL | localhost:5443 |
| Redis | localhost:6390 |

Ports are isolated from other Docker projects (e.g. `atn-resort-*` on 8010/5442).

---

## run.sh

```bash
./run.sh --dev                    # Start dev stack
./run.sh --dev --migrate --seeds  # Start + DB migrate + seed
./run.sh --prod --build           # Production build
./run.sh --stop                   # Stop containers
./run.sh --status                 # Health + LAN URLs
./run.sh --logs -f api            # Follow logs
./run.sh --help
```

---

## Repository structure

```
SentraGuard/
├── apps/
│   ├── api/          FastAPI backend, Celery workers, Alembic migrations
│   ├── web/          Next.js 14 frontend (en/ar i18n)
│   └── ml/           scikit-learn training pipelines
├── infra/            Docker Compose, nginx
├── packages/ui/      Shared design tokens
├── docs/             Documentation
├── .github/workflows CI pipeline
├── run.sh            Stack launcher
├── .env.example      Environment template (copy to .env)
└── README.md
```

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 14, TypeScript, Tailwind, TanStack Query, Zustand, next-intl |
| Backend | FastAPI, SQLAlchemy async, Alembic, Celery |
| Database | PostgreSQL 16 + pgvector |
| Cache / queue | Redis 7 |
| Storage | MinIO (S3-compatible) |
| ML | scikit-learn, imbalanced-learn, MLflow |
| Auth | JWT + RBAC (7 roles) |
| Infra | Docker Compose |

---

## Push to GitHub

See **[docs/GITHUB.md](./docs/GITHUB.md)** for complete commands.

Quick version:

```bash
cd /home/josaphat/Projects/SentraGuard
git init && git branch -M main
git add .
git commit -m "Initial commit: SentraGuard platform"
git remote add origin https://github.com/Josaphat12-tech/SentraGuard-Raandit.git
git push -u origin main
```

---

## Design — "The Watchpost at Dusk"

Deep indigo-navy surfaces, brass lantern accents, teal for safe states, coral-red only for confirmed threats. Mobile-ready dashboard with bottom navigation.

---

## License

Proprietary — Raandit Enterprise / Jok Mayen, Victoria University 2026.
