"""
TradeNova — Model Training Pipeline
=====================================
End-to-end training script for the Stock Market Volatility Prediction service.

Usage (from inside ml-service/):
    python train.py

Produces inside ml-service/models/:
    scaler.pkl            — StandardScaler fitted on regression features
    best_regression.pkl   — Best regression estimator (by R²)
    best_classifier.pkl   — Best classification estimator (by F1)
    kmeans_regime.pkl     — K-Means market-regime model (k=3)
    regime_scaler.pkl     — Separate StandardScaler for regime features
    metrics.json          — All model scores for every estimator
    regime_mapping.json   — {cluster_id: regime_name} mapping
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

# ── src imports ───────────────────────────────────────────────────────────────
from src.config import MODELS_DIR
from src.data_loader import load_multiple_stocks
from src.feature_engineering import (
    compute_indicators,
    create_target_classification,
    create_target_regression,
)
from src.models import (
    get_best_model,
    load_model,          # noqa: F401  (available for future use in this script)
    save_model,
    train_classification_models,
    train_regression_models,
)
from src.preprocessing import (
    add_volatility_labels,
    get_feature_columns,
    normalize_features,
    split_data,
)

# ── Constants ─────────────────────────────────────────────────────────────────
SYMBOLS: list[str] = ["AAPL", "MSFT", "GOOGL", "TSLA", "NVDA"]
REGIME_FEATURES: list[str] = ["return_5d", "volatility_20d", "RSI_14", "volume_ratio"]


# ── Helpers ───────────────────────────────────────────────────────────────────

def _print_reg_table(results: dict) -> None:
    """Print a formatted regression metrics table."""
    header = f"  {'Model':<22} | {'MSE':>10} | {'MAE':>10} | {'R²':>8}"
    sep    = "  " + "-" * (len(header) - 2)
    print(header)
    print(sep)
    for name, entry in results.items():
        print(
            f"  {name:<22} | {entry['mse']:>10.6f} | "
            f"{entry['mae']:>10.6f} | {entry['r2']:>8.4f}"
        )


def _print_clf_table(results: dict) -> None:
    """Print a formatted classification metrics table."""
    header = f"  {'Model':<28} | {'Accuracy':>8} | {'Precision':>9} | {'Recall':>6} | {'F1':>6}"
    sep    = "  " + "-" * (len(header) - 2)
    print(header)
    print(sep)
    for name, entry in results.items():
        print(
            f"  {name:<28} | {entry['accuracy']:>8.4f} | "
            f"{entry['precision']:>9.4f} | {entry['recall']:>6.4f} | "
            f"{entry['f1']:>6.4f}"
        )


def _metrics_without_model(results: dict) -> dict:
    """Strip non-serialisable objects (model, feature_importances) from results."""
    clean: dict = {}
    for name, entry in results.items():
        clean[name] = {
            k: (v.tolist() if isinstance(v, np.ndarray) else v)
            for k, v in entry.items()
            if k not in ("model",)
        }
    return clean


# ── Main pipeline ─────────────────────────────────────────────────────────────

def main() -> None:
    """Execute the full 10-step training pipeline."""

    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 1 — Load data
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[1/10] Loading 2 years of daily OHLCV data for 5 stocks...")
        df: pd.DataFrame = load_multiple_stocks(SYMBOLS, period="2y")
        if df.empty:
            raise RuntimeError("No data returned — check network / yfinance.")
        print(f"       Loaded {len(df)} rows across {df['symbol'].nunique()} symbols")
    except Exception as exc:
        print(f"[ERROR] Step 1 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 2 — Compute indicators
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[2/10] Computing 14 technical indicators...")
        df = compute_indicators(df)
        print(f"       DataFrame now has {len(df.columns)} columns")
    except Exception as exc:
        print(f"[ERROR] Step 2 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 3 — Regression target
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[3/10] Creating regression target (future 5-day volatility)...")
        df_reg: pd.DataFrame = create_target_regression(df)
        print(f"       Regression dataset: {len(df_reg)} rows")
    except Exception as exc:
        print(f"[ERROR] Step 3 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 4 — Classification target
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[4/10] Creating classification target (BUY/HOLD/SELL signal)...")
        df_clf: pd.DataFrame = create_target_classification(df)
        signal_counts = df_clf["target_signal"].value_counts()
        print(
            f"       BUY: {signal_counts.get(1, 0)}, "
            f"HOLD: {signal_counts.get(0, 0)}, "
            f"SELL: {signal_counts.get(-1, 0)}"
        )
    except Exception as exc:
        print(f"[ERROR] Step 4 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 5 — Volatility labels
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[5/10] Creating volatility class labels...")
        df_reg = add_volatility_labels(df_reg)
        label_counts = df_reg["volatility_class"].value_counts()
        print(
            f"       Low: {label_counts.get('Low', 0)}, "
            f"Med: {label_counts.get('Medium', 0)}, "
            f"High: {label_counts.get('High', 0)}"
        )
    except Exception as exc:
        print(f"[ERROR] Step 5 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 6 — Normalise & split
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[6/10] Normalizing features and splitting data...")
        feature_cols = get_feature_columns()

        # ── Regression ────────────────────────────────────────────────────────
        X_reg, scaler = normalize_features(df_reg, feature_cols)
        y_reg: np.ndarray = df_reg["target_volatility"].values
        X_reg_train, X_reg_test, y_reg_train, y_reg_test = split_data(X_reg, y_reg)

        # ── Classification — reuse fitted scaler (no refit → no leakage) ──────
        X_clf, _ = normalize_features(df_clf, feature_cols, scaler=scaler)
        y_clf: np.ndarray = df_clf["target_signal"].values
        X_clf_train, X_clf_test, y_clf_train, y_clf_test = split_data(X_clf, y_clf)

        save_model(scaler, MODELS_DIR / "scaler.pkl")
    except Exception as exc:
        print(f"[ERROR] Step 6 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 7 — Regression training
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[7/10] Training regression models...")
        reg_results: dict = train_regression_models(
            X_reg_train, y_reg_train, X_reg_test, y_reg_test
        )
        _print_reg_table(reg_results)
    except Exception as exc:
        print(f"[ERROR] Step 7 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 8 — Classification training
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[8/10] Training classification models...")
        clf_results: dict = train_classification_models(
            X_clf_train, y_clf_train, X_clf_test, y_clf_test
        )
        _print_clf_table(clf_results)
    except Exception as exc:
        print(f"[ERROR] Step 8 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 9 — Save best models + metrics.json
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[9/10] Saving best models...")

        best_reg_name, best_reg_model, best_r2 = get_best_model(reg_results, "r2")
        save_model(best_reg_model, MODELS_DIR / "best_regression.pkl")
        print(f"       Best regressor  : {best_reg_name}  (R²={best_r2:.4f})")

        best_clf_name, best_clf_model, best_f1 = get_best_model(clf_results, "f1")
        save_model(best_clf_model, MODELS_DIR / "best_classifier.pkl")
        print(f"       Best classifier : {best_clf_name}  (F1={best_f1:.4f})")

        # Save every classification model for the Live Signal Arena.
        save_model(clf_results["SVM_RBF"]["model"],      MODELS_DIR / "arena_svm.pkl")
        save_model(clf_results["KNN_5"]["model"],        MODELS_DIR / "arena_knn.pkl")
        save_model(clf_results["RandomForest"]["model"], MODELS_DIR / "arena_rf.pkl")
        save_model(clf_results["DecisionTree"]["model"], MODELS_DIR / "arena_dt.pkl")
        print("       Arena classifiers saved: SVM, KNN, RandomForest, DecisionTree")

        # Build serialisable metrics document
        metrics_doc: dict = {
            "regression":     _metrics_without_model(reg_results),
            "classification": _metrics_without_model(clf_results),
            "best_regression": {
                "name": best_reg_name,
                "r2":   round(best_r2, 6),
            },
            "best_classifier": {
                "name": best_clf_name,
                "f1":   round(best_f1, 6),
            },
        }

        metrics_path = MODELS_DIR / "metrics.json"
        metrics_path.write_text(
            json.dumps(metrics_doc, indent=2, default=str), encoding="utf-8"
        )
        print(f"       Metrics written to {metrics_path}")
    except Exception as exc:
        print(f"[ERROR] Step 9 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 10 — K-Means market regime clustering
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[10/10] Training market regime clustering (K-Means k=3)...")

        # Extract regime features from the regression dataset
        regime_df: pd.DataFrame = df_reg[REGIME_FEATURES].dropna().copy()

        # Fit a separate scaler so the regime model is self-contained
        regime_scaler = StandardScaler()
        X_regime: np.ndarray = regime_scaler.fit_transform(regime_df.values)

        kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
        kmeans.fit(X_regime)

        regime_df = regime_df.copy()
        regime_df["cluster"] = kmeans.labels_

        # Assign regime names by cluster mean of volatility_20d
        vol_col_idx = REGIME_FEATURES.index("volatility_20d")
        cluster_vol_means: dict[int, float] = (
            regime_df.groupby("cluster")["volatility_20d"].mean().to_dict()
        )
        # Sort clusters by mean volatility (ascending)
        sorted_clusters = sorted(cluster_vol_means, key=cluster_vol_means.get)
        regime_names: dict[int, str] = {
            sorted_clusters[0]: "Trending Bull",    # lowest volatility
            sorted_clusters[1]: "Sideways Choppy",  # middle volatility
            sorted_clusters[2]: "Trending Bear",    # highest volatility
        }

        # Print cluster summary
        cluster_sizes = regime_df["cluster"].value_counts().sort_index()
        print(f"  {'Cluster':>7} | {'Regime':<16} | {'Size':>6} | {'AvgVol_20d':>10}")
        print("  " + "-" * 48)
        for cid, size in cluster_sizes.items():
            print(
                f"  {cid:>7} | {regime_names[cid]:<16} | {size:>6} | "
                f"{cluster_vol_means[cid]:>10.6f}"
            )

        # Persist KMeans model and its scaler
        save_model(kmeans,        MODELS_DIR / "kmeans_regime.pkl")
        save_model(regime_scaler, MODELS_DIR / "regime_scaler.pkl")

        # Write regime_mapping.json — keys are string cluster IDs for JSON compat
        regime_mapping: dict[str, str] = {
            str(cid): name for cid, name in regime_names.items()
        }
        regime_mapping_path = MODELS_DIR / "regime_mapping.json"
        regime_mapping_path.write_text(
            json.dumps(regime_mapping, indent=2), encoding="utf-8"
        )
        print(f"       Regime mapping written to {regime_mapping_path}")
    except Exception as exc:
        print(f"[ERROR] Step 10 failed: {exc}")
        sys.exit(1)

    # ──────────────────────────────────────────────────────────────────────────
    # Step 11 — Save feature statistics for explainability
    # ──────────────────────────────────────────────────────────────────────────
    try:
        print("[11/11] Saving feature statistics for explainability...")
        feature_cols = get_feature_columns()
        feature_stats = {}
        for col in feature_cols:
            if col in df.columns:
                series = df[col].dropna()
                feature_stats[col] = {
                    "min": float(series.min()),
                    "max": float(series.max()),
                    "median": float(series.median()),
                    "std": float(series.std()),
                    "p25": float(series.quantile(0.25)),
                    "p75": float(series.quantile(0.75)),
                }
        stats_path = MODELS_DIR / "feature_stats.json"
        stats_path.write_text(json.dumps(feature_stats, indent=2), encoding="utf-8")
        print(f"       Feature stats written to {stats_path}")
    except Exception as exc:
        print(f"[ERROR] Step 11 failed: {exc}")
        # non-fatal

    # ── Final summary ─────────────────────────────────────────────────────────
    print()
    print("[DONE] Training complete! Models saved to ml-service/models/")
    print(f"   Best Regression: {best_reg_name} (R2={best_r2:.3f})")
    print(f"   Best Classifier: {best_clf_name} (F1={best_f1:.3f})")


if __name__ == "__main__":
    main()
