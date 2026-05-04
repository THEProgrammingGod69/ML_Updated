"""
Data Loader — fetch historical stock data via yfinance.
"""

from typing import List

import pandas as pd
import yfinance as yf


def load_stock_data(
    symbol: str = "AAPL",
    period: str = "2y",
    interval: str = "1d",
) -> pd.DataFrame:
    """
    Download OHLCV data for a single ticker.

    Parameters
    ----------
    symbol : str
        Ticker symbol (e.g. "AAPL", "TSLA").
    period : str
        Look-back window accepted by yfinance (e.g. "1y", "2y", "5y").
    interval : str
        Bar interval (e.g. "1d", "1h").

    Returns
    -------
    pd.DataFrame
        Cleaned DataFrame with columns:
        Date, Open, High, Low, Close, Volume, symbol.
    """
    ticker = yf.Ticker(symbol)
    df: pd.DataFrame = ticker.history(period=period, interval=interval)

    # Drop rows that contain any NaN values
    df = df.dropna()

    # Reset index so "Date" becomes a regular column
    df = df.reset_index()

    # Tag every row with the symbol for downstream merges
    df["symbol"] = symbol

    return df


def load_multiple_stocks(
    symbols: List[str],
    period: str = "2y",
) -> pd.DataFrame:
    """
    Download and concatenate data for several tickers.

    If a particular symbol fails to download, a warning is printed and
    the function continues with the remaining symbols.

    Parameters
    ----------
    symbols : list[str]
        List of ticker symbols.
    period : str
        Look-back window (default "2y").

    Returns
    -------
    pd.DataFrame
        Combined DataFrame for all successfully downloaded symbols.
    """
    frames: list[pd.DataFrame] = []

    for sym in symbols:
        try:
            df = load_stock_data(symbol=sym, period=period)
            frames.append(df)
            print(f"[OK] Loaded {len(df)} rows for {sym}")
        except Exception as exc:
            print(f"[WARN] Failed to load {sym}: {exc}")

    if not frames:
        return pd.DataFrame()

    combined = pd.concat(frames, ignore_index=True)
    return combined
