"""
Feature Engineering — technical indicators and target creation.

All functions are pure: they accept a DataFrame, return a new (or enriched)
copy, and produce no side effects or global state mutations.
"""

import pandas as pd


# ── Helper ────────────────────────────────────────────────────────────────────

def _ema(series: pd.Series, span: int) -> pd.Series:
    return series.ewm(span=span, adjust=False).mean()


# ── Public API ────────────────────────────────────────────────────────────────

def compute_indicators(df: pd.DataFrame) -> pd.DataFrame:
    """
    Compute 14 technical indicators and append them as new columns.

    The function is pure — it works on a copy of *df* so the caller's
    DataFrame is never mutated.

    Parameters
    ----------
    df : pd.DataFrame
        Raw OHLCV DataFrame with columns:
        ``Date``, ``Open``, ``High``, ``Low``, ``Close``, ``Volume``,
        ``symbol``.

    Returns
    -------
    pd.DataFrame
        Enriched DataFrame with the following additional columns:

        RSI_14, MACD, MACD_signal,
        BB_upper, BB_lower, BB_width,
        ATR_14, SMA_20, EMA_20,
        volume_ratio,
        return_1d, return_5d,
        volatility_5d, volatility_20d

        Rows containing NaN in *any* of these new columns are dropped and
        the index is reset before returning.
    """
    df = df.copy()

    # ── Momentum ──────────────────────────────────────────────────────────────
    delta = df["Close"].diff()
    gain = delta.clip(lower=0).rolling(14).mean()
    loss = (-delta.clip(upper=0)).rolling(14).mean()
    rs = gain / loss.replace(0, pd.NA)
    df["RSI_14"] = 100 - (100 / (1 + rs))

    ema_12 = _ema(df["Close"], 12)
    ema_26 = _ema(df["Close"], 26)
    df["MACD"] = ema_12 - ema_26
    df["MACD_signal"] = _ema(df["MACD"], 9)

    # ── Volatility bands ─────────────────────────────────────────────────────
    bb_mid = df["Close"].rolling(20).mean()
    bb_std = df["Close"].rolling(20).std()
    df["BB_upper"] = bb_mid + (2 * bb_std)
    df["BB_lower"] = bb_mid - (2 * bb_std)
    df["BB_width"] = (df["BB_upper"] - df["BB_lower"]) / df["Close"]

    # ── True Range ────────────────────────────────────────────────────────────
    prev_close = df["Close"].shift(1)
    true_range = pd.concat(
        [
            df["High"] - df["Low"],
            (df["High"] - prev_close).abs(),
            (df["Low"] - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    df["ATR_14"] = true_range.rolling(14).mean()

    # ── Moving averages ───────────────────────────────────────────────────────
    df["SMA_20"] = df["Close"].rolling(20).mean()
    df["EMA_20"] = _ema(df["Close"], 20)

    # ── Volume ────────────────────────────────────────────────────────────────
    df["volume_ratio"] = df["Volume"] / df["Volume"].rolling(20).mean()

    # ── Returns ───────────────────────────────────────────────────────────────
    df["return_1d"] = df["Close"].pct_change(1)
    df["return_5d"] = df["Close"].pct_change(5)

    # ── Realised volatility ───────────────────────────────────────────────────
    df["volatility_5d"]  = df["return_1d"].rolling(5).std()
    df["volatility_20d"] = df["return_1d"].rolling(20).std()

    # ── Drop NaN rows introduced by look-back periods ─────────────────────────
    new_cols = [
        "RSI_14", "MACD", "MACD_signal",
        "BB_upper", "BB_lower", "BB_width",
        "ATR_14", "SMA_20", "EMA_20",
        "volume_ratio",
        "return_1d", "return_5d",
        "volatility_5d", "volatility_20d",
    ]
    df = df.dropna(subset=new_cols).reset_index(drop=True)

    print(
        f"[feature_engineering] Computed {len(df.columns)} columns, {len(df)} rows"
    )
    return df


def create_target_regression(df: pd.DataFrame) -> pd.DataFrame:
    """
    Add a forward-looking continuous target for volatility regression.

    The target is the *future* 5-day realised volatility — i.e. what the
    model should learn to predict given today's features.

    Parameters
    ----------
    df : pd.DataFrame
        Enriched DataFrame produced by :func:`compute_indicators`.
        Must contain a ``volatility_5d`` column.

    Returns
    -------
    pd.DataFrame
        Same DataFrame with an added ``target_volatility`` column.
        The last 5 rows (which have no future data) and any remaining
        NaN rows in that column are removed. Index is reset.
    """
    df = df.copy()

    # Shift volatility_5d backward by 5 periods → future volatility
    df["target_volatility"] = df["volatility_5d"].shift(-5)

    # Drop the last 5 rows — they have no valid future data
    df = df.iloc[:-5]

    # Belt-and-suspenders: drop any remaining NaN targets
    df = df.dropna(subset=["target_volatility"]).reset_index(drop=True)

    return df


def create_target_classification(df: pd.DataFrame) -> pd.DataFrame:
    """
    Add a forward-looking categorical signal for classification.

    The signal is derived from the *future* 5-day return:

    * ``+1``  (BUY)  — future 5-day return > +1 %
    * ``-1``  (SELL) — future 5-day return < −1 %
    *  ``0``  (HOLD) — otherwise

    Parameters
    ----------
    df : pd.DataFrame
        Enriched DataFrame produced by :func:`compute_indicators`.
        Must contain a ``return_5d`` column.

    Returns
    -------
    pd.DataFrame
        Same DataFrame with an added ``target_signal`` column (int8).
        The last 5 rows and any remaining NaN rows are removed.
        Index is reset.
    """
    df = df.copy()

    # Future 5-day return: shift return_5d backward by 5 periods
    future_return = df["return_5d"].shift(-5)

    df["target_signal"] = 0  # default: HOLD
    df.loc[future_return >  0.01, "target_signal"] =  1   # BUY
    df.loc[future_return < -0.01, "target_signal"] = -1   # SELL

    # Cast to int8 to save memory
    df["target_signal"] = df["target_signal"].astype("int8")

    # Drop last 5 rows — they have no valid future return
    df = df.iloc[:-5]

    # Belt-and-suspenders: drop any remaining NaN rows for this column
    df = df.dropna(subset=["target_signal"]).reset_index(drop=True)

    return df
