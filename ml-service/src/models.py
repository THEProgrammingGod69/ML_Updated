"""
Models — training, evaluation, persistence, and loading of ML models.

Two independent training pipelines are provided:

* Regression  — predicts the *continuous* future 5-day realised volatility
  (target_volatility).  Models: LinearRegression, Ridge, Lasso.

* Classification — predicts a *discrete* trading signal (BUY / HOLD / SELL,
  encoded as +1 / 0 / -1 by feature_engineering, remapped to 2 / 1 / 0
  here for sklearn compatibility).  Models: SVC, KNN, RandomForest,
  DecisionTree.

All training functions return a uniform results dict so downstream code
(train.py, API routes) can iterate over models without knowing their types.

save_model / load_model wrap joblib for safe, versioned model persistence.
get_best_model selects the highest-scoring model from any results dict.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Dict, Tuple

import joblib
import numpy as np

# ── Regression estimators ─────────────────────────────────────────────────────
from sklearn.linear_model import Lasso, LinearRegression, Ridge

# ── Classification estimators ─────────────────────────────────────────────────
from sklearn.ensemble import RandomForestClassifier
from sklearn.neighbors import KNeighborsClassifier
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

# ── Regression metrics ────────────────────────────────────────────────────────
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

# ── Classification metrics ────────────────────────────────────────────────────
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
)


# ── Type aliases ──────────────────────────────────────────────────────────────
ResultsDict = Dict[str, Dict[str, Any]]


# ─────────────────────────────────────────────────────────────────────────────
# Regression
# ─────────────────────────────────────────────────────────────────────────────

def train_regression_models(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_test:  np.ndarray,
    y_test:  np.ndarray,
) -> ResultsDict:
    """
    Train three regression estimators and evaluate each on the test set.

    Parameters
    ----------
    X_train : np.ndarray, shape (n_train, n_features)
        Scaled training feature matrix.
    y_train : np.ndarray, shape (n_train,)
        Continuous target — future 5-day realised volatility.
    X_test : np.ndarray, shape (n_test, n_features)
        Scaled test feature matrix.
    y_test : np.ndarray, shape (n_test,)
        Ground-truth target for evaluation.

    Returns
    -------
    dict
        Keys are model names.  Each value is a dict with keys:

        ``model``  — fitted estimator object  
        ``mse``    — Mean Squared Error (lower is better)  
        ``mae``    — Mean Absolute Error (lower is better)  
        ``r2``     — R² coefficient of determination (higher is better)

    Example
    -------
    >>> results = train_regression_models(X_tr, y_tr, X_te, y_te)
    >>> best_name, best_model, best_r2 = get_best_model(results, metric="r2")
    """
    estimators: Dict[str, Any] = {
        "LinearRegression": LinearRegression(),
        "Ridge":            Ridge(alpha=1.0),
        "Lasso":            Lasso(alpha=0.01, max_iter=10_000),
    }

    results: ResultsDict = {}

    for name, estimator in estimators.items():
        print(f"[models] Training {name} (regression) …")
        estimator.fit(X_train, y_train)
        y_pred = estimator.predict(X_test)

        mse: float = float(mean_squared_error(y_test, y_pred))
        mae: float = float(mean_absolute_error(y_test, y_pred))
        r2:  float = float(r2_score(y_test, y_pred))

        results[name] = {
            "model": estimator,
            "mse":   mse,
            "mae":   mae,
            "r2":    r2,
        }
        print(
            f"[models]   {name:20s}  MSE={mse:.6f}  MAE={mae:.6f}  R²={r2:.4f}"
        )

    return results


# ─────────────────────────────────────────────────────────────────────────────
# Classification
# ─────────────────────────────────────────────────────────────────────────────

def train_classification_models(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_test:  np.ndarray,
    y_test:  np.ndarray,
) -> ResultsDict:
    """
    Train four classification estimators and evaluate each on the test set.

    The raw target values produced by
    :func:`src.feature_engineering.create_target_classification` are
    ``-1`` (SELL), ``0`` (HOLD), ``+1`` (BUY).  Scikit-learn classifiers
    expect non-negative integer labels, so we remap:

        -1 → 0  (SELL)
         0 → 1  (HOLD)
        +1 → 2  (BUY)

    Parameters
    ----------
    X_train : np.ndarray, shape (n_train, n_features)
        Scaled training feature matrix.
    y_train : np.ndarray, shape (n_train,)
        Raw signal labels in ``{-1, 0, 1}``.
    X_test : np.ndarray, shape (n_test, n_features)
        Scaled test feature matrix.
    y_test : np.ndarray, shape (n_test,)
        Raw signal labels in ``{-1, 0, 1}`` for evaluation.

    Returns
    -------
    dict
        Keys are model names.  Each value is a dict with keys:

        ``model``               — fitted estimator object  
        ``accuracy``            — overall accuracy  
        ``precision``           — weighted-average precision  
        ``recall``              — weighted-average recall  
        ``f1``                  — weighted-average F1 score  
        ``feature_importances`` — np.ndarray for RandomForest, else ``None``

    Example
    -------
    >>> results = train_classification_models(X_tr, y_tr, X_te, y_te)
    >>> best_name, best_model, best_f1 = get_best_model(results, metric="f1")
    """
    # Remap {-1, 0, 1} → {0, 1, 2} for sklearn compatibility
    y_train_mapped: np.ndarray = (y_train + 1).astype(int)
    y_test_mapped:  np.ndarray = (y_test  + 1).astype(int)

    estimators: Dict[str, Any] = {
        "SVM_RBF":      SVC(kernel="rbf", C=1.0, probability=True, random_state=42),
        "KNN_5":        KNeighborsClassifier(n_neighbors=5),
        "RandomForest": RandomForestClassifier(n_estimators=100, random_state=42),
        "DecisionTree": DecisionTreeClassifier(criterion="gini", random_state=42),
    }

    results: ResultsDict = {}

    for name, estimator in estimators.items():
        print(f"[models] Training {name} (classification) …")
        estimator.fit(X_train, y_train_mapped)
        y_pred = estimator.predict(X_test)

        accuracy:  float = float(accuracy_score(y_test_mapped, y_pred))
        precision: float = float(
            precision_score(y_test_mapped, y_pred, average="weighted", zero_division=0)
        )
        recall: float = float(
            recall_score(y_test_mapped, y_pred, average="weighted", zero_division=0)
        )
        f1: float = float(
            f1_score(y_test_mapped, y_pred, average="weighted", zero_division=0)
        )

        # Feature importances are only available for tree-based models
        feature_importances: np.ndarray | None = (
            estimator.feature_importances_
            if hasattr(estimator, "feature_importances_")
            else None
        )

        results[name] = {
            "model":               estimator,
            "accuracy":            accuracy,
            "precision":           precision,
            "recall":              recall,
            "f1":                  f1,
            "feature_importances": feature_importances,
        }
        print(
            f"[models]   {name:28s}  Acc={accuracy:.4f}  "
            f"P={precision:.4f}  R={recall:.4f}  F1={f1:.4f}"
        )

    return results


# ─────────────────────────────────────────────────────────────────────────────
# Model selection
# ─────────────────────────────────────────────────────────────────────────────

def get_best_model(
    results_dict: ResultsDict,
    metric: str = "r2",
) -> Tuple[str, Any, float]:
    """
    Select the best model from a results dict based on a scalar metric.

    Parameters
    ----------
    results_dict : dict
        Output of :func:`train_regression_models` or
        :func:`train_classification_models`.
    metric : str
        Key to maximise (e.g. ``"r2"``, ``"f1"``, ``"accuracy"``).
        The function always maximises — for minimisation metrics like
        ``"mse"`` or ``"mae"`` negate the values before calling or use
        a wrapper.

    Returns
    -------
    model_name : str
        Key of the best entry in *results_dict*.
    model_object : sklearn estimator
        Fitted model object ready for inference.
    metric_value : float
        The value of *metric* for the winning model.

    Raises
    ------
    KeyError
        If *metric* is absent from any entry in *results_dict*.
    ValueError
        If *results_dict* is empty.

    Example
    -------
    >>> name, model, score = get_best_model(reg_results, metric="r2")
    >>> print(f"Best regressor: {name}  R²={score:.4f}")
    """
    if not results_dict:
        raise ValueError("results_dict is empty — nothing to compare.")

    best_name: str = max(
        results_dict,
        key=lambda k: results_dict[k][metric],
    )
    best_entry = results_dict[best_name]
    return best_name, best_entry["model"], float(best_entry[metric])


# ─────────────────────────────────────────────────────────────────────────────
# Persistence
# ─────────────────────────────────────────────────────────────────────────────

def save_model(model: Any, path: str | Path) -> None:
    """
    Persist a fitted estimator to disk using joblib.

    Parent directories are created automatically so callers never need
    to ``mkdir`` manually.

    Parameters
    ----------
    model : sklearn estimator
        Any fitted scikit-learn estimator (or scaler, pipeline, etc.).
    path : str | Path
        Destination file path.  Convention: use ``.joblib`` extension
        (e.g. ``models/ridge_regressor.joblib``).
    """
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, path)
    print(f"[models] Saved model to {path}")


def load_model(path: str | Path) -> Any:
    """
    Load a previously saved model from disk.

    Parameters
    ----------
    path : str | Path
        Path to the ``.joblib`` file created by :func:`save_model`.

    Returns
    -------
    Any
        Deserialised estimator ready for inference.

    Raises
    ------
    FileNotFoundError
        If *path* does not exist, with a descriptive message pointing to
        the expected location.
    """
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(
            f"[models] Model file not found: {path}\n"
            "Run train.py first to generate and save trained models."
        )
    model = joblib.load(path)
    print(f"[models] Loaded model from {path}")
    return model
