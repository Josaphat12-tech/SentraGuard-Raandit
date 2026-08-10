"""Seed RBAC roles, permissions, demo org, and sample data."""

import asyncio
import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from app.config import get_settings
from app.core.security import get_password_hash
from app.models import (
    Branch,
    Dataset,
    DatasetVersion,
    Detection,
    Email,
    EmailFeature,
    ModelVersion,
    Organization,
    Permission,
    Role,
    RolloutConfig,
    TrainingContent,
    User,
    role_permissions,
    user_roles,
)
from app.services.detection import score_email_features, build_explanation

settings = get_settings()

PERMISSIONS = [
    ("organizations", "manage", "Manage organizations"),
    ("organizations", "read", "View organizations"),
    ("branches", "manage", "Manage branches"),
    ("branches", "read", "View branches"),
    ("users", "manage", "Manage users"),
    ("users", "read", "View users"),
    ("emails", "create", "Ingest emails"),
    ("emails", "read", "View emails"),
    ("detections", "read", "View detections"),
    ("detections", "override", "Override detections"),
    ("quarantine", "read", "View quarantine"),
    ("quarantine", "manage", "Manage quarantine"),
    ("feedback", "create", "Report suspicious emails"),
    ("feedback", "review", "Review feedback reports"),
    ("mlops", "read", "View MLOps Studio"),
    ("mlops", "manage", "Manage datasets"),
    ("mlops", "train", "Train models"),
    ("mlops", "deploy", "Deploy/rollback models"),
    ("integrations", "manage", "Manage email integrations"),
    ("audit", "read", "View audit logs"),
    ("rollout", "read", "View rollout configs"),
    ("rollout", "manage", "Manage rollout"),
    ("training", "read", "View training content"),
    ("training", "manage", "Manage training content"),
    ("policy", "read", "View policies"),
    ("policy", "manage", "Manage policies"),
]

ROLE_PERMISSIONS = {
    "super_admin": [p[0] + ":" + p[1] for p in PERMISSIONS],
    "it_manager": [
        "organizations:read", "branches:read", "users:manage", "users:read",
        "emails:create", "emails:read", "detections:read", "quarantine:read",
        "integrations:manage", "rollout:read", "audit:read",
    ],
    "cso": [
        "emails:read", "detections:read", "detections:override",
        "quarantine:read", "quarantine:manage", "feedback:review",
        "mlops:read", "mlops:manage", "mlops:train", "mlops:deploy",
        "audit:read", "training:manage",
    ],
    "branch_manager": [
        "branches:read", "emails:read", "detections:read",
        "quarantine:read", "rollout:read", "training:read",
    ],
    "compliance_officer": [
        "emails:read", "detections:read", "quarantine:read",
        "audit:read", "policy:read", "policy:manage", "feedback:review",
    ],
    "employee": [
        "emails:read", "detections:read", "feedback:create", "training:read",
    ],
    "auditor": [
        "emails:read", "detections:read", "audit:read", "policy:read",
    ],
}

DEMO_EMAILS = [
    {
        "subject": "URGENT: Loan Disbursement Approval Required — Client Akol Deng",
        "sender": "operations@raandlt.com",
        "body": "Dear Officer, Akol Deng's loan of SSP 2,500,000 has been approved. Click here immediately to verify your account and approve disbursement: https://raandit-secure.com/approve?id=88291. Act now before the window closes.",
        "status": "quarantined",
    },
    {
        "subject": "Re: Weekly Branch Report — Juba Main",
        "sender": "manager@raanditenterprise.ss",
        "body": "Please find attached the weekly branch performance summary for Juba Main. All KPIs are within target. No action required.",
        "status": "processed",
    },
    {
        "subject": "Microsoft Account Security Alert",
        "sender": "security@micros0ft.com",
        "body": "We detected unusual activity on your account. Update your credentials at https://micros0ft.com/verify to avoid suspension.",
        "status": "quarantined",
    },
    {
        "subject": "Client Meeting Confirmation — Thursday 2pm",
        "sender": "reception@raanditenterprise.ss",
        "body": "This confirms your meeting with Mrs. Ayen Garang on Thursday at 2pm at Juba Main branch.",
        "status": "processed",
    },
    {
        "subject": "Confidential Payment Instructions",
        "sender": "cfo@raandit-enterprise.com",
        "body": "Wire transfer of USD 15,000 required urgently. Approve disbursement via the link. This is confidential payment processing.",
        "status": "quarantined",
    },
]


async def seed() -> None:
    engine = create_async_engine(settings.database_url)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as db:
        existing = await db.execute(select(Organization).limit(1))
        if existing.scalar_one_or_none():
            print("Database already seeded. Skipping.")
            return

        org_id = uuid.uuid4()
        org = Organization(
            id=org_id,
            name="Raandit Enterprise",
            slug="raandit",
            description="Flagship deployment — Juba, South Sudan",
            ml_mode="lightweight",
        )
        db.add(org)

        branch_ids = {}
        for name, code, location in [
            ("Juba Main", "JUB-MAIN", "Juba, South Sudan"),
            ("Wau Branch", "WAU-01", "Wau, South Sudan"),
            ("Malakal Branch", "MAL-01", "Malakal, South Sudan"),
        ]:
            bid = uuid.uuid4()
            branch_ids[code] = bid
            db.add(Branch(
                id=bid, organization_id=org_id, name=name, code=code,
                location=location, rollout_stage="pilot" if code != "JUB-MAIN" else "staged",
            ))

        perm_map: dict[str, Permission] = {}
        for resource, action, desc in PERMISSIONS:
            pid = uuid.uuid4()
            perm = Permission(id=pid, resource=resource, action=action, description=desc)
            perm_map[f"{resource}:{action}"] = perm
            db.add(perm)
        await db.flush()

        role_map: dict[str, Role] = {}
        for slug, perm_codes in ROLE_PERMISSIONS.items():
            rid = uuid.uuid4()
            role = Role(
                id=rid,
                name=slug.replace("_", " ").title(),
                slug=slug,
                is_system=True,
            )
            role_map[slug] = role
            db.add(role)
        await db.flush()

        for slug, perm_codes in ROLE_PERMISSIONS.items():
            role = role_map[slug]
            for code in perm_codes:
                if code in perm_map:
                    await db.execute(
                        role_permissions.insert().values(
                            role_id=role.id, permission_id=perm_map[code].id
                        )
                    )

        users_data = [
            ("admin@raanditenterprise.ss", "Super Admin", "super_admin", None, "Admin@2026!"),
            ("it@raanditenterprise.ss", "IT Manager", "it_manager", None, "IT@2026!"),
            ("cso@raanditenterprise.ss", "Cybersecurity Officer", "cso", None, "CSO@2026!"),
            ("branch@raanditenterprise.ss", "Branch Manager", "branch_manager", "JUB-MAIN", "Branch@2026!"),
            ("compliance@raanditenterprise.ss", "Compliance Officer", "compliance_officer", None, "Comp@2026!"),
            ("staff@raanditenterprise.ss", "Staff Member", "employee", "JUB-MAIN", "Staff@2026!"),
        ]

        for email, name, role_slug, branch_code, password in users_data:
            uid = uuid.uuid4()
            user = User(
                id=uid,
                organization_id=org_id,
                branch_id=branch_ids.get(branch_code) if branch_code else None,
                email=email,
                hashed_password=get_password_hash(password),
                full_name=name,
                is_active=True,
                is_verified=True,
                good_catch_count=3 if role_slug == "employee" else 0,
            )
            db.add(user)
            await db.flush()
            await db.execute(
                user_roles.insert().values(user_id=uid, role_id=role_map[role_slug].id)
            )

        dataset_id = uuid.uuid4()
        ds = Dataset(
            id=dataset_id,
            organization_id=org_id,
            name="Raandit Email Corpus",
            description="Labeled email dataset from staff surveys and confirmed fraud cases",
            tags=["train", "fraud", "spear-phishing"],
        )
        db.add(ds)

        dv_id = uuid.uuid4()
        db.add(DatasetVersion(
            id=dv_id,
            dataset_id=dataset_id,
            version_number=1,
            storage_path="datasets/raandit/v1/corpus.csv",
            content_hash="a1b2c3d4e5f6",
            row_count=1250,
            class_distribution={"legitimate": 980, "spam": 120, "fraud": 100, "phishing": 50},
        ))
        ds.current_version_id = dv_id

        for name, version, stage, acc in [
            ("logistic-regression-baseline", "v0.9.0", "archived", 0.88),
            ("random-forest-fraud-detector", "v1.0.0", "production", 0.94),
            ("random-forest-v2", "v1.1.0-rc", "staged", 0.93),
            ("decision-tree-fast", "v0.8.1", "evaluated", 0.87),
            ("random-forest-draft", "v1.2.0-draft", "draft", 0.0),
        ]:
            mid = uuid.uuid4()
            db.add(ModelVersion(
                id=mid,
                organization_id=org_id,
                name=name,
                version=version,
                model_type="random_forest" if "forest" in name else "logistic_regression" if "logistic" in name else "decision_tree",
                model_family="lightweight",
                lifecycle_stage=stage,
                metrics={"accuracy": acc, "f1": acc - 0.04, "roc_auc": acc + 0.02, "precision": acc - 0.02, "recall": acc - 0.05},
                report_card={
                    "summary": f"This model achieved {acc * 100:.0f}% accuracy on the holdout set.",
                    "business_impact": "Supports branch-level fraud detection rollout.",
                },
            ))
            if stage == "production":
                model_id = mid

        for demo in DEMO_EMAILS:
            eid = uuid.uuid4()
            email = Email(
                id=eid,
                organization_id=org_id,
                branch_id=branch_ids["JUB-MAIN"],
                subject=demo["subject"],
                sender=demo["sender"],
                body_text=demo["body"],
                headers={"Received-SPF": "fail" if "raandlt" in demo["sender"] else "pass"},
                status=demo["status"],
                received_at=datetime.now(timezone.utc),
            )
            db.add(email)
            await db.flush()

            features = score_email_features(demo["subject"], demo["body"], demo["sender"], email.headers)
            explanation = build_explanation(features, features["risk_score"])

            db.add(EmailFeature(
                id=uuid.uuid4(),
                email_id=eid,
                spf_result=features["spf_result"],
                url_count=len(features["urls"]),
                suspicious_url_count=len(features["suspicious_domains"]),
                nlp_features={"matched_phrases": features["matched_phrases"]},
                extracted_urls=features["urls"],
                extracted_domains=features["domains"],
            ))

            db.add(Detection(
                id=uuid.uuid4(),
                email_id=eid,
                model_version_id=model_id,
                risk_score=features["risk_score"],
                risk_level=explanation["risk_level"],
                classification=explanation["classification"],
                confidence=features["risk_score"],
                explanation=explanation,
            ))
            await db.flush()

        db.add(TrainingContent(
            id=uuid.uuid4(),
            organization_id=org_id,
            title="Recognizing Spear-Fraud: Loan Approval Scams",
            slug="spear-fraud-loan-scams",
            content={
                "slides": [
                    {"title": "What is Spear-Fraud?", "body": "Targeted emails using real client names and internal jargon."},
                    {"title": "Red Flags", "body": "Urgent wire transfers, spoofed domains, requests to bypass procedures."},
                    {"title": "What To Do", "body": "Report immediately using the one-click button. Never click suspicious links."},
                ]
            },
            is_published=True,
            tags=["fraud", "spear-phishing"],
        ))

        for code in branch_ids:
            db.add(RolloutConfig(
                id=uuid.uuid4(),
                organization_id=org_id,
                branch_id=branch_ids[code],
                stage="staged" if code == "JUB-MAIN" else "pilot",
                adoption_metrics={
                    "usage_pct": 72 if code == "JUB-MAIN" else 34,
                    "time_to_first_report_hours": 4.2,
                    "training_completion_pct": 78,
                },
            ))

        await db.commit()
        print("Seed complete!")
        print("Demo logins (all passwords end with @2026!):")
        for email, _, _, _, _ in users_data:
            print(f"  {email}")


if __name__ == "__main__":
    asyncio.run(seed())
