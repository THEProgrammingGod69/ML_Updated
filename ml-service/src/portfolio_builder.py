import pandas as pd
import numpy as np
import joblib
import json
from scipy.optimize import minimize
from src.config import MODELS_DIR
from src.data_loader import load_multiple_stocks
from src.feature_engineering import compute_indicators

UNIVERSE = [
  "AAPL","MSFT","GOOGL","AMZN","TSLA","NVDA","META","JPM","BAC","GS",
  "JNJ","PFE","UNH","XOM","CVX","WMT","TGT","COST","DIS","NFLX",
  "SPOT","UBER","LYFT","ABNB","SQ","PYPL","COIN","AMD","INTC","QCOM",
  "T","VZ","NEE","D","SO","GE","CAT","MMM","BA","LMT",
  "GOLD","SLV","USO","GLD","BTC-USD","ETH-USD","SPY","QQQ","IWM","VIX"
]

UNIVERSE_META = {
    "AAPL": {"name": "Apple Inc", "sector": "Technology"},
    "MSFT": {"name": "Microsoft Corp", "sector": "Technology"},
    "GOOGL": {"name": "Alphabet Inc", "sector": "Technology"},
    "AMZN": {"name": "Amazon.com Inc", "sector": "Consumer Cyclical"},
    "TSLA": {"name": "Tesla Inc", "sector": "Consumer Cyclical"},
    "NVDA": {"name": "NVIDIA Corp", "sector": "Technology"},
    "META": {"name": "Meta Platforms Inc", "sector": "Technology"},
    "JPM": {"name": "JPMorgan Chase", "sector": "Financial Services"},
    "BAC": {"name": "Bank of America", "sector": "Financial Services"},
    "GS": {"name": "Goldman Sachs", "sector": "Financial Services"},
    "JNJ": {"name": "Johnson & Johnson", "sector": "Healthcare"},
    "PFE": {"name": "Pfizer Inc", "sector": "Healthcare"},
    "UNH": {"name": "UnitedHealth Group", "sector": "Healthcare"},
    "XOM": {"name": "Exxon Mobil Corp", "sector": "Energy"},
    "CVX": {"name": "Chevron Corp", "sector": "Energy"},
    "WMT": {"name": "Walmart Inc", "sector": "Consumer Defensive"},
    "TGT": {"name": "Target Corp", "sector": "Consumer Defensive"},
    "COST": {"name": "Costco Wholesale", "sector": "Consumer Defensive"},
    "DIS": {"name": "Walt Disney Co", "sector": "Communication Services"},
    "NFLX": {"name": "Netflix Inc", "sector": "Communication Services"},
    "SPOT": {"name": "Spotify Technology", "sector": "Communication Services"},
    "UBER": {"name": "Uber Technologies", "sector": "Industrials"},
    "LYFT": {"name": "Lyft Inc", "sector": "Industrials"},
    "ABNB": {"name": "Airbnb Inc", "sector": "Consumer Cyclical"},
    "SQ": {"name": "Block Inc", "sector": "Technology"},
    "PYPL": {"name": "PayPal Holdings", "sector": "Financial Services"},
    "COIN": {"name": "Coinbase Global", "sector": "Financial Services"},
    "AMD": {"name": "Advanced Micro Devices", "sector": "Technology"},
    "INTC": {"name": "Intel Corp", "sector": "Technology"},
    "QCOM": {"name": "QUALCOMM Inc", "sector": "Technology"},
    "T": {"name": "AT&T Inc", "sector": "Communication Services"},
    "VZ": {"name": "Verizon Communications", "sector": "Communication Services"},
    "NEE": {"name": "NextEra Energy", "sector": "Utilities"},
    "D": {"name": "Dominion Energy", "sector": "Utilities"},
    "SO": {"name": "Southern Co", "sector": "Utilities"},
    "GE": {"name": "General Electric", "sector": "Industrials"},
    "CAT": {"name": "Caterpillar Inc", "sector": "Industrials"},
    "MMM": {"name": "3M Co", "sector": "Industrials"},
    "BA": {"name": "Boeing Co", "sector": "Industrials"},
    "LMT": {"name": "Lockheed Martin", "sector": "Industrials"},
    "GOLD": {"name": "Barrick Gold Corp", "sector": "Basic Materials"},
    "SLV": {"name": "iShares Silver Trust", "sector": "Commodity"},
    "USO": {"name": "United States Oil Fund", "sector": "Commodity"},
    "GLD": {"name": "SPDR Gold Trust", "sector": "Commodity"},
    "BTC-USD": {"name": "Bitcoin", "sector": "Crypto"},
    "ETH-USD": {"name": "Ethereum", "sector": "Crypto"},
    "SPY": {"name": "SPDR S&P 500 ETF", "sector": "Index ETF"},
    "QQQ": {"name": "Invesco QQQ Trust", "sector": "Index ETF"},
    "IWM": {"name": "iShares Russell 2000 ETF", "sector": "Index ETF"},
    "VIX": {"name": "Volatility Index", "sector": "Index ETF"}
}

def load_universe_data(period="1y"):
    cache_path = MODELS_DIR / "universe_returns.pkl"
    if cache_path.exists():
        return pd.read_pickle(cache_path)
        
    df = load_multiple_stocks(UNIVERSE, period=period)
    if df.empty:
        return pd.DataFrame()
        
    df['return'] = df.groupby('symbol')['Close'].pct_change()
    returns_df = df.pivot(index='Date', columns='symbol', values='return')
    returns_df = returns_df.dropna(how='all')
    
    returns_df.to_pickle(cache_path)
    return returns_df

def compute_portfolio_metrics(selected_symbols, universe_returns_df, weights_dict=None):
    if not selected_symbols:
        return {
             "symbols": [],
             "diversification_score": 0,
             "volatility_score": 0,
             "bear_exposure": 0,
             "overall_score": 0,
             "avg_pairwise_correlation": 0,
             "pairwise_correlations": [],
             "score_breakdown": {
               "diversification": {"score": 0, "weight": 0.5},
               "volatility":      {"score": 0, "weight": 0.3},
               "regime_safety":   {"score": 0, "weight": 0.2}
             },
             "warnings": []
        }
    
    valid_symbols = [s for s in selected_symbols if s in universe_returns_df.columns]
    if len(valid_symbols) == 0:
        return {"symbols": [], "overall_score": 0}
        
    subset = universe_returns_df[valid_symbols].dropna()
    
    n = len(valid_symbols)
    if weights_dict is None:
        weights = np.array([1.0/n]*n)
    else:
        w_list = [weights_dict.get(sym, 1.0/n) for sym in valid_symbols]
        w_sum = sum(w_list)
        if w_sum > 0:
            weights = np.array([w/w_sum for w in w_list])
        else:
            weights = np.array([1.0/n]*n)
    
    if len(valid_symbols) > 1:
        corr_matrix = subset.corr()
        upper_tri = corr_matrix.where(np.triu(np.ones(corr_matrix.shape), k=1).astype(bool))
        avg_pairwise_corr = upper_tri.mean().mean()
        if pd.isna(avg_pairwise_corr):
            avg_pairwise_corr = 0
            
        pairwise_correlations = []
        high_corr_count = 0
        warnings = []
        for i in range(len(valid_symbols)):
            for j in range(i+1, len(valid_symbols)):
                sym_i = valid_symbols[i]
                sym_j = valid_symbols[j]
                c = corr_matrix.loc[sym_i, sym_j]
                
                risk = "low"
                if c > 0.7:
                    risk = "high"
                    warnings.append(f"{sym_i} and {sym_j} are highly correlated ({c:.2f})")
                    if c > 0.85:
                        high_corr_count += 1
                elif c >= 0.4:
                    risk = "medium"
                    
                pairwise_correlations.append({
                    "pair": [sym_i, sym_j],
                    "correlation": float(c),
                    "risk_level": risk
                })
    else:
        avg_pairwise_corr = 0
        pairwise_correlations = []
        high_corr_count = 0
        warnings = []
        
    div_score = max(0, 100 * (1 - avg_pairwise_corr))
    div_score = max(0, div_score - (high_corr_count * 10))
    
    portfolio_daily_return = (subset * weights).sum(axis=1)
    portfolio_vol = portfolio_daily_return.std() * np.sqrt(252)
    if pd.isna(portfolio_vol):
        portfolio_vol = 0
    vol_score = max(0, 100 - portfolio_vol * 400)
    
    bear_count = 0
    try:
        kmeans = joblib.load(MODELS_DIR / "kmeans_regime.pkl")
        regime_scaler = joblib.load(MODELS_DIR / "regime_scaler.pkl")
        mapping = json.loads((MODELS_DIR / "regime_mapping.json").read_text())
        bear_cluster_id = None
        for k, v in mapping.items():
            if v == "Trending Bear":
                bear_cluster_id = int(k)
                break
                
        if bear_cluster_id is not None:
            df_recent = load_multiple_stocks(valid_symbols, period="2mo")
            if not df_recent.empty:
                df_recent = compute_indicators(df_recent)
                for sym in valid_symbols:
                    sym_df = df_recent[df_recent['symbol'] == sym]
                    if not sym_df.empty:
                        last_row = sym_df.iloc[-1]
                        regime_features = ["return_5d", "volatility_20d", "RSI_14", "volume_ratio"]
                        features = last_row[regime_features].values.reshape(1, -1)
                        features = np.nan_to_num(features)
                        features_scaled = regime_scaler.transform(features)
                        cluster = kmeans.predict(features_scaled)[0]
                        if cluster == bear_cluster_id:
                            bear_count += 1
    except Exception as e:
        print(f"[WARN] Failed to compute regime exposure: {e}")
        
    bear_exposure = (bear_count / len(valid_symbols)) * 100 if len(valid_symbols) > 0 else 0
    
    if bear_count > 0:
        warnings.append(f"{bear_count} of {len(valid_symbols)} stocks are in Trending Bear regime")
    
    overall_score = (div_score * 0.5) + (vol_score * 0.3) + ((100 - bear_exposure) * 0.2)
    
    return {
         "symbols": valid_symbols,
         "diversification_score": round(float(div_score), 2),
         "volatility_score": round(float(vol_score), 2),
         "bear_exposure": round(float(bear_exposure), 2),
         "overall_score": round(float(overall_score), 2),
         "avg_pairwise_correlation": round(float(avg_pairwise_corr), 4),
         "pairwise_correlations": pairwise_correlations,
         "score_breakdown": {
           "diversification": {"score": round(float(div_score), 2), "weight": 0.5},
           "volatility":      {"score": round(float(vol_score), 2), "weight": 0.3},
           "regime_safety":   {"score": round(100 - float(bear_exposure), 2), "weight": 0.2}
         },
         "warnings": warnings,
         "portfolio_vol_ann": round(float(portfolio_vol), 4)
    }

def suggest_replacements(symbol_to_replace, current_portfolio, universe_returns_df, n=3):
    if symbol_to_replace not in current_portfolio:
        return []
        
    base_metrics = compute_portfolio_metrics(current_portfolio, universe_returns_df)
    base_score = base_metrics.get("overall_score", 0)
    
    candidates = [s for s in UNIVERSE if s not in current_portfolio and s in universe_returns_df.columns]
    
    suggestions = []
    for cand in candidates:
        new_portfolio = [s for s in current_portfolio if s != symbol_to_replace] + [cand]
        new_metrics = compute_portfolio_metrics(new_portfolio, universe_returns_df)
        new_score = new_metrics.get("overall_score", 0)
        
        improvement = new_score - base_score
        
        if improvement > 0:
            avg_corr = new_metrics.get("avg_pairwise_correlation", 0)
            suggestions.append({
                "symbol": cand,
                "improvement": round(float(improvement), 2),
                "new_score": round(float(new_score), 2),
                "reason": f"Low correlation with existing holdings (avg {avg_corr:.2f})"
            })
            
    suggestions.sort(key=lambda x: x["improvement"], reverse=True)
    return suggestions[:n]

def get_universe_metadata():
    res = []
    for sym in UNIVERSE:
        meta = UNIVERSE_META.get(sym, {"name": sym, "sector": "Unknown"})
        res.append({
            "symbol": sym,
            "name": meta["name"],
            "sector": meta["sector"]
        })
    return res

def compute_efficient_frontier(selected_symbols, universe_returns_df, n_portfolios=500):
    """
    Monte Carlo simulation of random portfolio weights + Optimization for Min Vol / Max Sharpe.
    """
    valid_symbols = [s for s in selected_symbols if s in universe_returns_df.columns]
    if len(valid_symbols) < 2:
        return {"error": "Need at least 2 valid symbols"}
        
    subset = universe_returns_df[valid_symbols].dropna()
    if subset.empty:
        return {"error": "No overlapping data"}
        
    mean_returns = subset.mean(axis=0) * 252
    cov_matrix = subset.cov() * 252
    risk_free_rate = 0.04
    
    frontier_points = []
    n = len(valid_symbols)
    
    for _ in range(n_portfolios):
        w = np.random.random(n)
        w /= np.sum(w)
        
        p_ret = np.sum(mean_returns * w)
        p_vol = np.sqrt(np.dot(w.T, np.dot(cov_matrix, w)))
        sharpe = (p_ret - risk_free_rate) / p_vol if p_vol > 0 else 0
        
        frontier_points.append({
            "return": float(p_ret),
            "volatility": float(p_vol),
            "sharpe": float(sharpe),
            "weights": {sym: float(w[i]) for i, sym in enumerate(valid_symbols)}
        })
        
    constraints = ({'type': 'eq', 'fun': lambda x: np.sum(x) - 1})
    bounds = tuple((0.0, 1.0) for _ in range(n))
    init_guess = np.array([1.0 / n] * n)
    
    def get_vol(weights):
        return np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights)))
        
    min_vol_res = minimize(get_vol, init_guess, method='SLSQP', bounds=bounds, constraints=constraints)
    min_vol_w = min_vol_res.x
    min_vol_ret = np.sum(mean_returns * min_vol_w)
    min_vol_vol = get_vol(min_vol_w)
    min_vol_sharpe = (min_vol_ret - risk_free_rate) / min_vol_vol if min_vol_vol > 0 else 0
    
    def neg_sharpe(weights):
        p_ret = np.sum(mean_returns * weights)
        p_vol = get_vol(weights)
        if p_vol == 0: return 0
        return -(p_ret - risk_free_rate) / p_vol
        
    max_sharpe_res = minimize(neg_sharpe, init_guess, method='SLSQP', bounds=bounds, constraints=constraints)
    max_sharpe_w = max_sharpe_res.x
    max_sharpe_ret = np.sum(mean_returns * max_sharpe_w)
    max_sharpe_vol = get_vol(max_sharpe_w)
    max_sharpe_sharpe = (max_sharpe_ret - risk_free_rate) / max_sharpe_vol if max_sharpe_vol > 0 else 0
    
    eq_w = init_guess
    eq_ret = np.sum(mean_returns * eq_w)
    eq_vol = get_vol(eq_w)
    eq_sharpe = (eq_ret - risk_free_rate) / eq_vol if eq_vol > 0 else 0
    
    return {
        "frontier_points": frontier_points,
        "min_vol_portfolio": {
            "return": float(min_vol_ret),
            "volatility": float(min_vol_vol),
            "sharpe": float(min_vol_sharpe),
            "weights": {sym: float(min_vol_w[i]) for i, sym in enumerate(valid_symbols)}
        },
        "max_sharpe_portfolio": {
            "return": float(max_sharpe_ret),
            "volatility": float(max_sharpe_vol),
            "sharpe": float(max_sharpe_sharpe),
            "weights": {sym: float(max_sharpe_w[i]) for i, sym in enumerate(valid_symbols)}
        },
        "equal_weight_portfolio": {
            "return": float(eq_ret),
            "volatility": float(eq_vol),
            "sharpe": float(eq_sharpe),
            "weights": {sym: float(eq_w[i]) for i, sym in enumerate(valid_symbols)}
        }
    }

def backtest_portfolio(symbols, weights_dict, universe_returns_df, benchmark="SPY"):
    """
    Run historical backtest of the given weighted portfolio vs SPY benchmark.
    """
    valid_symbols = [s for s in symbols if s in universe_returns_df.columns]
    if not valid_symbols:
        return {"error": "No valid symbols for backtest"}
        
    subset = universe_returns_df[valid_symbols].dropna()
    if subset.empty:
        return {"error": "No overlapping data"}
        
    n = len(valid_symbols)
    w_list = [weights_dict.get(sym, 1.0/n) for sym in valid_symbols]
    w_sum = sum(w_list)
    if w_sum > 0:
        w_arr = np.array([w/w_sum for w in w_list])
    else:
        w_arr = np.array([1.0/n]*n)
        
    portfolio_daily_returns = (subset * w_arr).sum(axis=1)
    
    if benchmark in universe_returns_df.columns:
        benchmark_returns = universe_returns_df[benchmark].loc[subset.index]
        benchmark_returns = benchmark_returns.fillna(0)
    else:
        benchmark_returns = pd.Series(0, index=subset.index)
        
    portfolio_cumulative = (1 + portfolio_daily_returns).cumprod() * 100
    benchmark_cumulative = (1 + benchmark_returns).cumprod() * 100
    
    total_return = (portfolio_cumulative.iloc[-1] / 100) - 1
    bench_return = (benchmark_cumulative.iloc[-1] / 100) - 1
    alpha = total_return - bench_return
    
    cummax = portfolio_cumulative.cummax()
    drawdown = (portfolio_cumulative - cummax) / cummax
    max_drawdown = float(drawdown.min())
    
    years = len(subset) / 252
    annualized_return = (1 + total_return) ** (1 / years) - 1 if years > 0 else 0
    annualized_vol = portfolio_daily_returns.std() * np.sqrt(252)
    sharpe = annualized_return / annualized_vol if annualized_vol > 0 else 0
    
    cov_pb = np.cov(portfolio_daily_returns, benchmark_returns)[0, 1]
    var_b = np.var(benchmark_returns)
    beta = float(cov_pb / var_b) if var_b > 0 else 1.0
    
    calmar_ratio = annualized_return / abs(max_drawdown) if abs(max_drawdown) > 0 else 0
    
    curve = []
    for d, p_val, b_val, dd_val in zip(subset.index, portfolio_cumulative, benchmark_cumulative, drawdown):
        curve.append({
            "date": pd.to_datetime(d).strftime('%Y-%m-%d'),
            "portfolio": float(p_val),
            "benchmark": float(b_val),
            "drawdown": float(dd_val * 100)
        })
        
    return {
        "cumulative_curve": curve,
        "metrics": {
            "total_return": float(total_return),
            "benchmark_return": float(bench_return),
            "alpha": float(alpha),
            "max_drawdown": float(max_drawdown),
            "annualized_return": float(annualized_return),
            "annualized_vol": float(annualized_vol),
            "sharpe": float(sharpe),
            "beta": float(beta),
            "calmar_ratio": float(calmar_ratio)
        }
    }
