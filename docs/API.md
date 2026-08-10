# API Reference (Overview)

Base URL: `http://localhost:8020/api/v1`  
Interactive docs: http://localhost:8020/docs

## Authentication

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "email": "admin@raanditenterprise.ss", "password": "Admin@2026!" }
```

Returns `access_token` and `refresh_token`. Send on subsequent requests:

```http
Authorization: Bearer <access_token>
```

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/auth/login` | POST | Obtain JWT tokens |
| `/auth/refresh` | POST | Refresh access token |
| `/auth/me` | GET | Current user + permissions |

## Core modules

### Emails

| Endpoint | Permission | Description |
|----------|------------|-------------|
| `GET /emails` | emails:read | List emails (optional `?status=`) |
| `GET /emails/{id}` | emails:read | Email detail + body |
| `GET /emails/{id}/detection` | detections:read | Detection + explanation |
| `POST /emails/upload` | emails:create | Upload `.eml` / `.mbox` |
| `POST /emails/{id}/report` | feedback:create | Good Catch report |

### Quarantine

| Endpoint | Permission | Description |
|----------|------------|-------------|
| `GET /quarantine/list` | quarantine:read | High-risk detections |
| `POST /quarantine/{id}/release` | quarantine:manage | Release email |

### MLOps

| Endpoint | Permission | Description |
|----------|------------|-------------|
| `GET /mlops/datasets` | mlops:read | Dataset catalog |
| `POST /mlops/datasets/{id}/upload` | mlops:manage | Upload CSV/EML/MBOX/DOCX |
| `GET /mlops/dataset-versions/{id}/eda` | mlops:read | EDA stats |
| `POST /mlops/training-runs` | mlops:train | Start training job |
| `GET /mlops/models` | mlops:read | Model registry |
| `POST /mlops/models/{id}/promote` | mlops:deploy | Promote to production |

### Admin & impact

| Endpoint | Permission | Description |
|----------|------------|-------------|
| `GET /admin/impact` | authenticated | Live impact metrics |
| `GET /admin/rollout` | rollout:read | Branch rollout configs |
| `GET /admin/leaderboard` | authenticated | Good Catch leaderboard |

### Training

| Endpoint | Permission | Description |
|----------|------------|-------------|
| `GET /training/modules` | training:read | Published modules |
| `POST /training/modules/{id}/complete` | training:read | Mark complete |

### Integrations

| Endpoint | Permission | Description |
|----------|------------|-------------|
| `GET /integrations/status` | integrations:manage | Graph configured? |
| `GET /integrations/graph/authorize` | integrations:manage | OAuth redirect URL |

## WebSocket

```
ws://localhost:8020/ws/alerts
```

Events: `threat_alert`, `training_progress` (Redis pub/sub from Celery).

## RBAC

Every protected route uses `require_permission("resource:action")`. See [RBAC_MATRIX.md](./RBAC_MATRIX.md).
