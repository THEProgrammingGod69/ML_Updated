"""
Portfolio risk analytics using correlation, PCA, and K-Means clustering.
"""

from __future__ import annotations

from itertools import combinations
from math import sqrt
from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler

from src.data_loader import load_multiple_stocks


RISK_HIGH = "High Correlation Risk"
RISK_MODERATE = "Moderate Risk"
RISK_DIVERSIFIED = "Diversified"


def _safe_float(value: Any, precision: int = 4) -> float:
    """Return a rounded JSON-safe float."""
    if pd.isna(value) or np.isinf(value):
        return 0.0
    return round(float(value), precision)


def _build_returns_matrix(symbols: list[str], period: str) -> pd.DataFrame:
    """Load prices and return an aligned daily returns matrix."""
    raw = load_multiple_stocks(symbols, period=period)
    if raw.empty:
        raise ValueError("No historical data returned for the requested symbols.")

    df = raw[["Date", "Close", "symbol"]].copy()
    df["Date"] = pd.to_datetime(df["Date"]).dt.tz_localize(None)
    df = df.sort_values(["symbol", "Date"])
    df["return_1d"] = df.groupby("symbol")["Close"].pct_change()

    returns_df = (
        df.pivot(index="Date", columns="symbol", values="return_1d")
        .reindex(columns=symbols)
        .dropna(how="any")
    )

    if returns_df.empty:
        raise ValueError("Not enough overlapping return history for the selected symbols.")

    return returns_df


def _average_pairwise_correlation(corr_matrix: pd.DataFrame, members: list[str]) -> float:
    """Average pairwise correlation for a group of symbols."""
    if len(members) <= 1:
        symbol = members[0]
        others = [col for col in corr_matrix.columns if col != symbol]
        if not others:
            return 1.0
        return float(corr_matrix.loc[symbol, others].mean())

    values = [
        float(corr_matrix.loc[left, right])
        for left, right in combinations(members, 2)
    ]
    return float(np.mean(values)) if values else 0.0


def _assign_risk_tiers(
    symbols: list[str],
    labels: np.ndarray,
    corr_matrix: pd.DataFrame,
) -> dict[int, str]:
    """Rank clusters by within-cluster correlation and map them to risk tiers."""
    cluster_scores: dict[int, float] = {}
    for cluster_id in sorted(set(int(label) for label in labels)):
        members = [symbol for symbol, label in zip(symbols, labels) if int(label) == cluster_id]
        cluster_scores[cluster_id] = _average_pairwise_correlation(corr_matrix, members)

    ranked = sorted(cluster_scores, key=cluster_scores.get)
    if len(ranked) == 1:
        return {ranked[0]: RISK_HIGH}
    if len(ranked) == 2:
        return {
            ranked[0]: RISK_DIVERSIFIED,
            ranked[1]: RISK_HIGH,
        }

    return {
        ranked[0]: RISK_DIVERSIFIED,
        ranked[1]: RISK_MODERATE,
        ranked[-1]: RISK_HIGH,
    }


def _pairwise_portfolio_stats(corr_matrix: pd.DataFrame, symbols: list[str]) -> dict[str, Any]:
    """Compute portfolio-level correlation summary values."""
    pairs: list[tuple[str, str, float]] = [
        (left, right, float(corr_matrix.loc[left, right]))
        for left, right in combinations(symbols, 2)
    ]

    if not pairs:
        return {
            "avg_pairwise_correlation": 1.0,
            "most_correlated_pair": [symbols[0], symbols[0]],
            "least_correlated_pair": [symbols[0], symbols[0]],
            "diversification_score": 0.0,
        }

    avg_corr = float(np.mean([value for _, _, value in pairs]))
    most_pair = max(pairs, key=lambda item: item[2])
    least_pair = min(pairs, key=lambda item: item[2])
    diversification_score = max(0.0, min(1.0, 1 - avg_corr))

    return {
        "avg_pairwise_correlation": _safe_float(avg_corr, 4),
        "most_correlated_pair": [most_pair[0], most_pair[1]],
        "least_correlated_pair": [least_pair[0], least_pair[1]],
        "diversification_score": _safe_float(diversification_score, 4),
    }


def analyze_portfolio(symbols: list[str], period: str = "1y") -> dict[str, Any]:
    """
    Analyze watchlist correlation structure using PCA and K-Means.

    Parameters
    ----------
    symbols
        Stock symbols to include in the analysis.
    period
        yfinance lookback period, for example "6mo" or "1y".
    """
    clean_symbols = []
    for symbol in symbols:
        normalized = str(symbol).upper().strip()
        if normalized and normalized not in clean_symbols:
            clean_symbols.append(normalized)

    if not clean_symbols:
        raise ValueError("At least one symbol is required.")

    returns_df = _build_returns_matrix(clean_symbols, period)
    corr_matrix = returns_df.corr().reindex(index=clean_symbols, columns=clean_symbols)

    padded_coords = np.zeros((len(clean_symbols), 3), dtype=float)
    explained_variance = [0.0, 0.0, 0.0]

    if len(clean_symbols) == 1:
        n_components = 1
        explained_variance[0] = 1.0
    else:
        # Symbols are samples, aligned daily returns are features.
        symbol_return_matrix = returns_df[clean_symbols].T.values
        scaled = StandardScaler().fit_transform(symbol_return_matrix)

        n_components = min(len(clean_symbols), 3)
        pca = PCA(n_components=n_components, random_state=42)
        coords = pca.fit_transform(scaled)
        padded_coords[:, :n_components] = coords

        for idx, value in enumerate(pca.explained_variance_ratio_):
            explained_variance[idx] = _safe_float(value, 4)

    n_clusters = min(3, len(clean_symbols))
    if n_clusters == 1:
        labels = np.array([0])
    else:
        kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
        labels = kmeans.fit_predict(padded_coords[:, :n_components])

    risk_tiers = _assign_risk_tiers(clean_symbols, labels, corr_matrix)

    pca_coords = [
        {
            "symbol": symbol,
            "pc1": _safe_float(padded_coords[idx, 0], 6),
            "pc2": _safe_float(padded_coords[idx, 1], 6),
            "pc3": _safe_float(padded_coords[idx, 2], 6),
        }
        for idx, symbol in enumerate(clean_symbols)
    ]

    clusters = [
        {
            "symbol": symbol,
            "cluster_id": int(labels[idx]),
            "risk_tier": risk_tiers[int(labels[idx])],
            "pc1": _safe_float(padded_coords[idx, 0], 6),
            "pc2": _safe_float(padded_coords[idx, 1], 6),
            "pc3": _safe_float(padded_coords[idx, 2], 6),
        }
        for idx, symbol in enumerate(clean_symbols)
    ]

    symbol_stats = []
    for symbol in clean_symbols:
        other_symbols = [other for other in clean_symbols if other != symbol]
        avg_correlation = (
            float(corr_matrix.loc[symbol, other_symbols].mean())
            if other_symbols
            else 1.0
        )
        symbol_stats.append({
            "symbol": symbol,
            "volatility": _safe_float(returns_df[symbol].std() * sqrt(252), 4),
            "avg_correlation": _safe_float(avg_correlation, 4),
            "cluster_id": int(labels[clean_symbols.index(symbol)]),
            "risk_tier": risk_tiers[int(labels[clean_symbols.index(symbol)])],
        })

    return {
        "symbols": clean_symbols,
        "correlation_matrix": [
            [_safe_float(corr_matrix.loc[row, col], 4) for col in clean_symbols]
            for row in clean_symbols
        ],
        "pca_coords": pca_coords,
        "clusters": clusters,
        "symbol_stats": symbol_stats,
        "explained_variance": explained_variance,
        "portfolio_stats": _pairwise_portfolio_stats(corr_matrix, clean_symbols),
    }
