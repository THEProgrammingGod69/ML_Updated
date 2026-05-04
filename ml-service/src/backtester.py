"""
ML strategy backtesting utilities.

The backtester applies the trained classifier to historical feature rows and
simulates a simple long-only portfolio:
  - BUY opens a full-cash position when flat.
  - SELL exits the full position.
  - HOLD leaves the current state unchanged.
"""

from __future__ import annotations

from math import floor, sqrt
from typing import Any

import numpy as np
import pandas as pd


def _date_to_str(value: Any) -> str:
    """Return a stable YYYY-MM-DD date string for pandas/native date values."""
    if pd.isna(value):
        return ""
    try:
        return pd.to_datetime(value).strftime("%Y-%m-%d")
    except Exception:
        return str(value)


def _to_float(value: Any, precision: int = 4) -> float:
    """Convert numpy/pandas numbers to rounded JSON-safe floats."""
    if pd.isna(value) or np.isinf(value):
        return 0.0
    return round(float(value), precision)


def _normalise_signal(raw_signal: Any, uses_raw_signal_labels: bool) -> int:
    """
    Convert classifier output into the requested 0=SELL, 1=HOLD, 2=BUY format.

    Some saved models may emit {-1, 0, 1}; current models emit {0, 1, 2}.
    """
    signal = int(raw_signal)
    if uses_raw_signal_labels:
        return signal + 1
    return signal


def run_backtest(
    df: pd.DataFrame,
    model: Any,
    scaler: Any,
    feature_cols: list[str],
    initial_capital: float = 10000,
) -> dict[str, Any]:
    """
    Run a long-only ML signal strategy over historical rows.

    Parameters
    ----------
    df
        Historical OHLCV + indicator DataFrame. Must include Date, Close, and
        all columns in feature_cols.
    model
        Trained classifier returning SELL/HOLD/BUY classes.
    scaler
        Fitted scaler used during model training.
    feature_cols
        Ordered feature columns expected by the scaler/model.
    initial_capital
        Starting cash balance.
    """
    if df.empty:
        raise ValueError("No historical rows available for backtest.")
    if initial_capital <= 0:
        raise ValueError("initial_capital must be greater than 0.")

    required_cols = ["Date", "Close", *feature_cols]
    missing_cols = [col for col in required_cols if col not in df.columns]
    if missing_cols:
        raise ValueError(f"Backtest data is missing columns: {missing_cols}")

    data = df.dropna(subset=required_cols).copy().reset_index(drop=True)
    if data.empty:
        raise ValueError("No complete rows available after indicator cleanup.")

    X = scaler.transform(data[feature_cols].values)
    model_classes = set(getattr(model, "classes_", []))
    uses_raw_signal_labels = -1 in model_classes
    signals = [
        _normalise_signal(signal, uses_raw_signal_labels)
        for signal in model.predict(X)
    ]

    cash = float(initial_capital)
    shares = 0
    buy_lots = 0
    current_trade: dict[str, Any] | None = None
    trades: list[dict[str, Any]] = []
    curve_rows: list[dict[str, Any]] = []

    first_close = float(data.iloc[0]["Close"])
    buy_hold_shares = float(initial_capital) / first_close if first_close > 0 else 0.0

    for idx, row in data.iterrows():
        close_price = float(row["Close"])
        date_str = _date_to_str(row["Date"])
        signal = signals[idx]

        if signal == 2 and shares == 0 and close_price > 0:
            shares_to_buy = floor(cash / close_price)
            if shares_to_buy > 0:
                shares = shares_to_buy
                cash -= shares * close_price
                buy_lots += 1
                current_trade = {
                    "buy_date": date_str,
                    "buy_price": close_price,
                    "shares": shares,
                }

        elif signal == 0 and shares > 0:
            sell_value = shares * close_price
            buy_price = float(current_trade["buy_price"]) if current_trade else close_price
            pnl = (close_price - buy_price) * shares
            pnl_pct = ((close_price - buy_price) / buy_price * 100) if buy_price else 0.0

            cash += sell_value
            trades.append({
                "buy_date": current_trade["buy_date"] if current_trade else "",
                "buy_price": _to_float(buy_price, 4),
                "sell_date": date_str,
                "sell_price": _to_float(close_price, 4),
                "pnl": _to_float(pnl, 2),
                "pnl_pct": _to_float(pnl_pct, 2),
            })
            shares = 0
            current_trade = None

        portfolio_value = cash + shares * close_price
        buy_hold_value = buy_hold_shares * close_price
        curve_rows.append({
            "date": date_str,
            "value": _to_float(portfolio_value, 2),
            "buy_hold": _to_float(buy_hold_value, 2),
        })

    # Close any still-open lot at the final close for realized trade reporting.
    if shares > 0 and current_trade is not None:
        last_row = data.iloc[-1]
        final_close = float(last_row["Close"])
        buy_price = float(current_trade["buy_price"])
        pnl = (final_close - buy_price) * shares
        pnl_pct = ((final_close - buy_price) / buy_price * 100) if buy_price else 0.0
        trades.append({
            "buy_date": current_trade["buy_date"],
            "buy_price": _to_float(buy_price, 4),
            "sell_date": _date_to_str(last_row["Date"]),
            "sell_price": _to_float(final_close, 4),
            "pnl": _to_float(pnl, 2),
            "pnl_pct": _to_float(pnl_pct, 2),
        })

    portfolio_values = pd.Series([point["value"] for point in curve_rows], dtype="float64")
    daily_returns = portfolio_values.pct_change().replace([np.inf, -np.inf], np.nan).dropna()

    final_value = float(portfolio_values.iloc[-1])
    last_close = float(data.iloc[-1]["Close"])
    total_return_pct = (final_value - initial_capital) / initial_capital * 100
    buy_hold_return_pct = (last_close - first_close) / first_close * 100 if first_close else 0.0

    if len(daily_returns) > 1 and float(daily_returns.std()) != 0:
        sharpe_ratio = float(daily_returns.mean() / daily_returns.std() * sqrt(252))
    else:
        sharpe_ratio = 0.0

    wins = sum(1 for trade in trades if trade["sell_price"] > trade["buy_price"])
    win_rate_pct = (wins / len(trades) * 100) if trades else 0.0

    drawdowns = 1 - portfolio_values / portfolio_values.cummax()
    max_drawdown_pct = float(drawdowns.max() * 100) if not drawdowns.empty else 0.0

    return {
        "portfolio_curve": curve_rows,
        "trades": trades,
        "metrics": {
            "total_return_pct": _to_float(total_return_pct, 2),
            "buy_hold_return_pct": _to_float(buy_hold_return_pct, 2),
            "sharpe_ratio": _to_float(sharpe_ratio, 3),
            "win_rate_pct": _to_float(win_rate_pct, 2),
            "max_drawdown_pct": _to_float(max_drawdown_pct, 2),
            "total_trades": int(buy_lots),
            "initial_capital": _to_float(initial_capital, 2),
        },
    }
