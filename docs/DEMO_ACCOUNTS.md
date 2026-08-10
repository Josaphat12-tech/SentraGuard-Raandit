# Demo Accounts

Seeded by `apps/api/scripts/seed.py` when you run `./run.sh --dev --migrate --seeds`.

All passwords follow the pattern `Role@2026!`.

| Email | Full name | Role | Branch | Password |
|-------|-----------|------|--------|------------|
| admin@raanditenterprise.ss | Super Admin | super_admin | — | Admin@2026! |
| it@raanditenterprise.ss | IT Manager | it_manager | — | IT@2026! |
| cso@raanditenterprise.ss | Cybersecurity Officer | cso | — | CSO@2026! |
| branch@raanditenterprise.ss | Branch Manager | branch_manager | JUB-MAIN | Branch@2026! |
| compliance@raanditenterprise.ss | Compliance Officer | compliance_officer | — | Comp@2026! |
| staff@raanditenterprise.ss | Staff Member | employee | JUB-MAIN | Staff@2026! |

## Seeded branches

| Code | Name | Rollout stage |
|------|------|---------------|
| JUB-MAIN | Juba Main | staged |
| WAU-01 | Wau Branch | pilot |
| MAL-01 | Malakal Branch | pilot |

## Sample data included

- Quarantined fraud/phishing emails with Explainable AI highlights
- One published training module (spear-fraud awareness)
- One dataset version in MLOps catalog
- Rollout configs and adoption metrics per branch
- Good Catch leaderboard seed entry

**Do not use these credentials in production.** Re-seed with real users before go-live.
