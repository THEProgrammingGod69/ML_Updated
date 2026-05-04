"""
Preprocessing — the bridge between feature engineering and model training.

Responsibilities:
  1. Define the canonical feature column contract (get_feature_columns).
  2. Normalise feature matrices for ML consumption (normalize_features).
  3. Bucket continuous volatility into categorical labels (add_volatility_labels).
  4. Split data chronologically without shuffling — critical for time series
     correctness; shuffling would allow future data to leak into the training
     set (split_data).

All functions are pure: they accept inputs, return outputs, and produce no
side effects or global state mutations.
"""

from typing import List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler


# ── Feature contract ──────────────────────────────────────────────────────────

def get_feature_columns() -> List[str]:
    """
    Return the canonical, ordered list of feature column names.

    This list is the **sole source of truth** shared between training and
    inference.  The order must never change — any model serialised to disk
    was trained with exactly this column order, and inference must present
    features in the same order.

    Returns
    -------
    list[str]
        11 feature columns produced by
        :func:`src.feature_engineering.compute_indicators`.

    Notes
    -----
    Excluded intentionally:
    * ``BB_upper`` / ``BB_lower`` — redundant; ``BB_width`` already encodes
      the band spread normalised by price.
    * ``volatility_5d`` — this column is the *source* of the regression
      target (``target_volatility``).  Including it as a feature would cause
      severe data leakage.
    """
    return [
        "RSI_14",
        "MACD",
        "MACD_signal",
        "BB_width",
        "ATR_14",
        "SMA_20",
        "EMA_20",
        "volume_ratio",
        "return_1d",
        "return_5d",
        "volatility_20d",
    ]


# ── Normalisation ─────────────────────────────────────────────────────────────

def normalize_features(
    df: pd.DataFrame,
    feature_cols: Optional[List[str]] = None,
    scaler: Optional[StandardScaler] = None,
) -> Tuple[np.ndarray, StandardScaler]:
    """
    Extract and standardise feature columns from *df*.

    Parameters
    ----------
    df : pd.DataFrame
        Enriched DataFrame produced by
        :func:`src.feature_engineering.compute_indicators`.
    feature_cols : list[str] | None
        Columns to extract and normalise.  When ``None``, falls back to
        :func:`get_feature_columns` — the canonical feature set.
    scaler : StandardScaler | None
        * ``None`` (default, training mode) — a fresh ``StandardScaler``
          is fitted on *df* and returned alongside the scaled array.
        * Pre-fitted scaler (inference mode) — applied with
          ``transform`` only; the scaler is **never** refitted.  This
          prevents test-set statistics from contaminating the scaler.

    Returns
    -------
    X_scaled : np.ndarray, shape (n_samples, n_features)
        Standardised feature matrix (mean ≈ 0, std ≈ 1).
    scaler : StandardScaler
        Fitted scaler object.  Persist this with ``joblib.dump`` after
        training so inference can reuse the same statistics.

    Notes
    -----
    Any residual NaN values in the feature columns are imputed with the
    **column mean** before scaling.  This is statistically preferable to
    filling with 0 (which would distort the StandardScaler since 0 is
    rarely the distribution centre of financial indicators).
    """
    if feature_cols is None:
        feature_cols = get_feature_columns()

    # Extract and copy to avoid mutating the caller's DataFrame
    X: pd.DataFrame = df[feature_cols].copy()

    # Per-column mean imputation — preserves the distribution shape
    for col in feature_cols:
        col_mean = X[col].mean()
        X[col] = X[col].fillna(col_mean)

    X_values: np.ndarray = X.values

    if scaler is None:
        # Training mode: fit a new scaler and transform
        scaler = StandardScaler()
        X_scaled: np.ndarray = scaler.fit_transform(X_values)
    else:
        # Inference mode: use the pre-fitted scaler without refitting
        X_scaled = scaler.transform(X_values)

    return X_scaled, scaler


# ── Volatility labelling ──────────────────────────────────────────────────────

def add_volatility_labels(df: pd.DataFrame) -> pd.DataFrame:
    """
    Bin the continuous ``target_volatility`` column into three named classes.

    The percentile thresholds are computed from the distribution of
    ``target_volatility`` within the passed-in DataFrame.  Pass only the
    **training set** here to avoid test-set leakage into the bucket edges.

    Parameters
    ----------
    df : pd.DataFrame
        DataFrame produced by
        :func:`src.feature_engineering.create_target_regression`.
        Must contain a ``target_volatility`` column.

    Returns
    -------
    pd.DataFrame
        Same DataFrame with two additional columns:

        ``volatility_class`` : str — ``"Low"``, ``"Medium"``, or ``"High"``
        ``volatility_class_int`` : int — ``0``, ``1``, or ``2``

    Raises
    ------
    KeyError
        If ``target_volatility`` is absent from *df*.
    """
    df = df.copy()

    if "target_volatility" not in df.columns:
        raise KeyError(
            "'target_volatility' column not found. "
            "Run create_target_regression() before add_volatility_labels()."
        )

    p33: float = df["target_volatility"].quantile(0.33)
    p66: float = df["target_volatility"].quantile(0.66)

    # pd.cut handles boundary conditions and produces a clean Categorical
    df["volatility_class"] = pd.cut(
        df["target_volatility"],
        bins=[-np.inf, p33, p66, np.inf],
        labels=["Low", "Medium", "High"],
        include_lowest=True,
    ).astype(str)  # convert Categorical → str for JSON serialisability

    # Integer encoding for ML models that require numeric targets
    _label_map: dict = {"Low": 0, "Medium": 1, "High": 2}
    df["volatility_class_int"] = df["volatility_class"].map(_label_map).astype("int8")

    return df


# ── Train / test splitting ────────────────────────────────────────────────────

def split_data(
    X: np.ndarray,
    y: np.ndarray,
    test_size: float = 0.2,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Split feature matrix and target vector into train and test sets.

    .. warning::
        ``shuffle=False`` is **mandatory** for time-series data.
        Shuffling would allow rows from the future to appear in the
        training set, producing unrealistically optimistic evaluation
        metrics (data leakage).

    Parameters
    ----------
    X : np.ndarray, shape (n_samples, n_features)
        Scaled feature matrix from :func:`normalize_features`.
    y : np.ndarray, shape (n_samples,)
        Target vector (continuous for regression, integer for
        classification).
    test_size : float, optional
        Fraction of samples reserved for testing.  Default ``0.2``
        (80 / 20 split).

    Returns
    -------
    X_train : np.ndarray
    X_test  : np.ndarray
    y_train : np.ndarray
    y_test  : np.ndarray
        Chronologically ordered splits.  The test set always contains
        the most *recent* ``test_size`` fraction of rows.
    """
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        shuffle=False,   # ← preserve chronological order; no data leakage
    )

    print(
        f"[split_data] Train: {len(X_train)} samples, Test: {len(X_test)} samples"
    )

    return X_train, X_test, y_train, y_test
