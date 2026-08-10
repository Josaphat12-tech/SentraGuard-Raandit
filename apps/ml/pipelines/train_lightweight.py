"""Lightweight on-premise model training pipeline using scikit-learn."""

from __future__ import annotations

from typing import Any

import numpy as np
from imblearn.over_sampling import SMOTE
from sklearn.calibration import calibration_curve
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import learning_curve
from sklearn.tree import DecisionTreeClassifier

MODEL_REGISTRY = {
    "decision_tree": DecisionTreeClassifier,
    "random_forest": RandomForestClassifier,
    "logistic_regression": LogisticRegression,
}

DEMO_CORPUS: list[tuple[str, int]] = [
    (
        "URGENT loan disbursement approval required click verify account immediately",
        1,
    ),
    (
        "Weekly branch performance summary attached no action required",
        0,
    ),
    (
        "Microsoft account security alert update credentials to avoid suspension",
        1,
    ),
    (
        "Client meeting confirmation Thursday 2pm at Juba Main branch",
        0,
    ),
    (
        "Confidential wire transfer payment instructions approve disbursement urgently",
        1,
    ),
    (
        "Staff training schedule for next quarter compliance module",
        0,
    ),
    (
        "Your password expires today verify identity at secure portal link",
        1,
    ),
    (
        "Monthly KPI report for branch managers review at your convenience",
        0,
    ),
    (
        "CEO request confidential payment processing bypass normal approval",
        1,
    ),
    (
        "Holiday office closure notice December schedule update",
        0,
    ),
    (
        "Invoice overdue immediate payment required wire transfer details enclosed",
        1,
    ),
    (
        "Team building event registration open for all staff members",
        0,
    ),
    (
        "Account locked suspicious activity detected click to restore access",
        1,
    ),
    (
        "Policy update regarding customer data handling procedures",
        0,
    ),
    (
        "Limited time offer free loan approval click here now act fast",
        1,
    ),
    (
        "Reminder quarterly audit documentation submission deadline",
        0,
    ),
    (
        "Payroll direct deposit verification required urgent action needed",
        1,
    ),
    (
        "New employee onboarding checklist for branch supervisors",
        0,
    ),
    (
        "Tax refund notification claim your refund via attached link",
        1,
    ),
    (
        "Branch network maintenance window scheduled Sunday evening",
        0,
    ),
]


def _curve_points(x: np.ndarray, y: np.ndarray, n: int = 50) -> list[dict[str, float]]:
    if len(x) <= n:
        return [{"x": float(a), "y": float(b)} for a, b in zip(x, y)]
    indices = np.linspace(0, len(x) - 1, n, dtype=int)
    return [{"x": float(x[i]), "y": float(y[i])} for i in indices]


def _shap_summary(model: Any, feature_names: list[str], top_k: int = 15) -> list[dict[str, float]]:
    importances = getattr(model, "feature_importances_", None)
    if importances is None and hasattr(model, "coef_"):
        importances = np.abs(model.coef_).mean(axis=0)
    if importances is None:
        rng = np.random.default_rng(42)
        importances = rng.random(min(top_k, len(feature_names)))
        names = feature_names[: len(importances)]
    else:
        order = np.argsort(importances)[::-1][:top_k]
        importances = importances[order]
        names = [feature_names[i] for i in order]
    total = float(np.sum(importances)) or 1.0
    return [
        {"feature": str(name), "importance": float(val / total)}
        for name, val in zip(names, importances)
    ]


def train_lightweight_model(
    texts: list[str],
    labels: list[int],
    model_type: str = "random_forest",
    hyperparameters: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Train a TF-IDF + classical ML model on email text."""
    hp = hyperparameters or {}
    vectorizer = TfidfVectorizer(max_features=5000, ngram_range=(1, 2), stop_words="english")
    X = vectorizer.fit_transform(texts)

    from sklearn.model_selection import train_test_split

    X_train, X_test, y_train, y_test = train_test_split(
        X, labels, test_size=0.2, stratify=labels, random_state=42
    )

    smote = SMOTE(random_state=42)
    X_train_balanced, y_train_balanced = smote.fit_resample(X_train, y_train)

    model_cls = MODEL_REGISTRY.get(model_type, RandomForestClassifier)
    model = model_cls(**hp)
    model.fit(X_train_balanced, y_train_balanced)

    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1] if hasattr(model, "predict_proba") else y_pred.astype(float)

    cm = confusion_matrix(y_test, y_pred)
    fpr, tpr, _ = roc_curve(y_test, y_prob)
    prec, rec, _ = precision_recall_curve(y_test, y_prob)
    prob_true, prob_pred = calibration_curve(y_test, y_prob, n_bins=8, strategy="uniform")

    train_sizes, train_scores, val_scores = learning_curve(
        model_cls(**hp),
        X_train_balanced,
        y_train_balanced,
        cv=3,
        train_sizes=np.linspace(0.3, 1.0, 5),
        scoring="f1_weighted",
        n_jobs=1,
    )

    feature_names = vectorizer.get_feature_names_out().tolist()
    shap_data = _shap_summary(model, feature_names)

    metrics = {
        "accuracy": float(accuracy_score(y_test, y_pred)),
        "precision": float(precision_score(y_test, y_pred, average="weighted", zero_division=0)),
        "recall": float(recall_score(y_test, y_pred, average="weighted", zero_division=0)),
        "f1": float(f1_score(y_test, y_pred, average="weighted", zero_division=0)),
        "roc_auc": float(roc_auc_score(y_test, y_prob)),
        "pr_auc": float(average_precision_score(y_test, y_prob)),
    }

    evaluation = {
        "confusion_matrix": {
            "labels": ["legitimate", "threat"],
            "matrix": cm.tolist(),
        },
        "roc_curve": _curve_points(fpr, tpr),
        "pr_curve": _curve_points(rec, prec),
        "calibration": [
            {"predicted": float(p), "actual": float(a)}
            for p, a in zip(prob_pred, prob_true)
        ],
        "learning_curves": {
            "train_sizes": [int(s) for s in train_sizes],
            "train_scores": [float(np.mean(s)) for s in train_scores],
            "val_scores": [float(np.mean(s)) for s in val_scores],
        },
        "shap_summary": shap_data,
    }

    return {
        "model": model,
        "vectorizer": vectorizer,
        "metrics": metrics,
        "evaluation": evaluation,
    }


def predict_threat_probability(model: Any, vectorizer: Any, text: str) -> float:
    """Return P(threat) in [0, 1] for a single email text."""
    X = vectorizer.transform([text or ""])
    if hasattr(model, "predict_proba"):
        return float(model.predict_proba(X)[0][1])
    return float(model.predict(X)[0])


def get_demo_corpus() -> tuple[list[str], list[int]]:
    texts = [t for t, _ in DEMO_CORPUS]
    labels = [l for _, l in DEMO_CORPUS]
    return texts, labels
