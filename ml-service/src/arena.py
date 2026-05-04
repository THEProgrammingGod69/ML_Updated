"""
Live Signal Arena helpers.

Loads every trained classification model and runs them side-by-side over the
same normalized feature vector.
"""

from __future__ import annotations

from collections import Counter
from typing import Any

import joblib
import numpy as np

from src.config import MODELS_DIR


CLASSIFIER_FILES = {
    "SVM": "arena_svm.pkl",
    "KNN": "arena_knn.pkl",
    "RandomForest": "arena_rf.pkl",
    "DecisionTree": "arena_dt.pkl",
}

SIGNAL_LABELS = {
    0: "SELL",
    1: "HOLD",
    2: "BUY",
}

SIGNAL_CODES = {
    0: -1,
    1: 0,
    2: 1,
}


def load_all_classifiers() -> dict[str, Any]:
    """Load all four classifier artifacts used by the arena."""
    classifiers: dict[str, Any] = {}
    missing: list[str] = []

    for model_name, filename in CLASSIFIER_FILES.items():
        path = MODELS_DIR / filename
        if not path.exists():
            missing.append(filename)
            continue
        classifiers[model_name] = joblib.load(path)

    if missing:
        raise FileNotFoundError(
            "Arena classifier models not trained. Missing: "
            + ", ".join(missing)
            + ". Run train.py first."
        )

    return classifiers


def _confidence(model: Any, normalized_features: np.ndarray, raw_prediction: int) -> float:
    """Return model confidence using predict_proba when available."""
    if not hasattr(model, "predict_proba"):
        return 0.6

    try:
        probabilities = model.predict_proba(normalized_features)[0]
        classes = list(getattr(model, "classes_", []))
        if raw_prediction in classes:
            idx = classes.index(raw_prediction)
            return round(float(probabilities[idx]), 4)
        return round(float(np.max(probabilities)), 4)
    except Exception:
        return 0.6


def predict_all(
    features_array: np.ndarray,
    classifiers: dict[str, Any],
    scaler: Any | None = None,
) -> dict[str, dict[str, float | int | str]]:
    """
    Run all arena classifiers over the same feature vector.

    features_array should already be normalized. The optional scaler argument is
    accepted for compatibility with callers that keep model/scaler together.
    """
    predictions: dict[str, dict[str, float | int | str]] = {}

    for model_name, model in classifiers.items():
        raw_prediction = int(model.predict(features_array)[0])
        mapped_class = raw_prediction if raw_prediction in SIGNAL_LABELS else raw_prediction + 1
        mapped_class = int(max(0, min(2, mapped_class)))

        predictions[model_name] = {
            "signal": SIGNAL_LABELS[mapped_class],
            "signal_code": SIGNAL_CODES[mapped_class],
            "confidence": _confidence(model, features_array, raw_prediction),
        }

    return predictions


def evaluate_accuracy(predictions_history: list[dict[str, Any]]) -> dict[str, float]:
    """
    Evaluate each model's directional accuracy against actual movement.

    Each history row should have:
        {"actual_movement": +1/-1/0, "predictions": {model: signal_code}}
    """
    totals: Counter[str] = Counter()
    correct: Counter[str] = Counter()

    for round_result in predictions_history:
        actual = int(round_result.get("actual_movement", 0))
        predictions = round_result.get("predictions", {})

        for model_name, signal_code in predictions.items():
            totals[model_name] += 1
            if int(signal_code) == actual:
                correct[model_name] += 1

    return {
        model_name: round(correct[model_name] / total, 4) if total else 0.0
        for model_name, total in totals.items()
    }


def consensus_from_predictions(
    predictions: dict[str, dict[str, float | int | str]]
) -> tuple[str, float]:
    """Return majority-vote consensus label and agreement fraction."""
    signals = [str(item["signal"]) for item in predictions.values()]
    if not signals:
        return "HOLD", 0.0

    counts = Counter(signals)
    consensus, count = counts.most_common(1)[0]
    return consensus, round(count / len(signals), 4)
