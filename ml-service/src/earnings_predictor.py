"""
Earnings Shock Predictor module.
Predicts post-earnings stock movement (Beat, Miss, InLine) based on 10 days of pre-earnings price action.
"""

import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from sklearn.naive_bayes import GaussianNB
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, confusion_matrix
import joblib
from scipy.spatial.distance import cosine

from src.data_loader import load_stock_data
from src.feature_engineering import compute_indicators

def get_earnings_dates(symbol: str) -> list[str]:
    """Get list of past and future earnings dates for a symbol using yfinance."""
    try:
        ticker = yf.Ticker(symbol)
        ed = ticker.earnings_dates
        if ed is None or ed.empty:
            return []
        
        dates = []
        for d in ed.index:
            if pd.notnull(d):
                ts = pd.to_datetime(d)
                dates.append(ts.strftime('%Y-%m-%d'))
        
        dates.sort()
        return dates
    except Exception as e:
        print(f"[get_earnings_dates] Error fetching dates for {symbol}: {e}")
        return []

def build_earnings_features(df: pd.DataFrame, earnings_date: str) -> dict | None:
    """Extract features from the 10 trading days before the earnings date."""
    if "Date" in df.columns:
        df = df.set_index("Date")
    
    df.index = pd.to_datetime(df.index)
    edate = pd.to_datetime(earnings_date).tz_localize(None)
    
    if df.index.tz is not None:
        df.index = df.index.tz_localize(None)

    pre_data = df[df.index < edate]
    
    if len(pre_data) < 10:
        return None
    
    last_10 = pre_data.iloc[-10:]
    post_data = df[df.index >= edate]
    
    target_label = None
    post_ret = 0.0
    if len(post_data) >= 2:
        day0_close = post_data.iloc[0]["Close"]
        day1_close = post_data.iloc[1]["Close"]
        
        post_ret = (day1_close - day0_close) / day0_close
        if post_ret >= 0.02:
            target_label = "Beat"
        elif post_ret <= -0.02:
            target_label = "Miss"
        else:
            target_label = "InLine"

    try:
        pre_earnings_return = (last_10.iloc[-1]["Close"] - last_10.iloc[0]["Close"]) / last_10.iloc[0]["Close"]
        pre_earnings_vol = last_10["return_1d"].std()
        price_to_sma20 = last_10.iloc[-1]["Close"] / last_10.iloc[-1]["SMA_20"]
        rsi_pre = last_10.iloc[-1]["RSI_14"]
        
        vol_first_5 = last_10.iloc[:5]["Volume"].mean()
        vol_last_5 = last_10.iloc[-5:]["Volume"].mean()
        volume_trend = vol_last_5 / vol_first_5 if vol_first_5 > 0 else 1.0
        
        bb_upper = last_10.iloc[-1]["BB_upper"]
        bb_lower = last_10.iloc[-1]["BB_lower"]
        close_price = last_10.iloc[-1]["Close"]
        bb_position = (close_price - bb_lower) / (bb_upper - bb_lower) if (bb_upper - bb_lower) > 0 else 0.5
        
        res = {
            "pre_earnings_return": pre_earnings_return,
            "pre_earnings_vol": pre_earnings_vol,
            "price_to_sma20": price_to_sma20,
            "rsi_pre": rsi_pre,
            "volume_trend": volume_trend,
            "bb_position": bb_position
        }
        
        if target_label is not None:
            res["target"] = target_label
            res["post_earnings_return"] = post_ret
            
        return res
    except Exception as e:
        return None

def build_earnings_dataset(symbol: str, period: str = "5y") -> pd.DataFrame:
    """Build a complete training dataset for a symbol's past earnings."""
    df = load_stock_data(symbol, period=period)
    if df.empty:
        return pd.DataFrame()
        
    df = compute_indicators(df)
    dates = get_earnings_dates(symbol)
    
    rows = []
    for d in dates:
        if pd.to_datetime(d) >= datetime.now():
            continue
            
        features = build_earnings_features(df, d)
        if features and "target" in features:
            features["date"] = d
            rows.append(features)
            
    return pd.DataFrame(rows)

def train_earnings_models(df: pd.DataFrame):
    """Train Naive Bayes and Logistic Regression models on the dataset and return stats."""
    feature_cols = [
        "pre_earnings_return", "pre_earnings_vol", "price_to_sma20",
        "rsi_pre", "volume_trend", "bb_position"
    ]
    
    target_map = {"Miss": 0, "InLine": 1, "Beat": 2}
    inverse_map = {0: "Miss", 1: "InLine", 2: "Beat"}
    
    df = df.dropna(subset=feature_cols + ["target"]).copy()
    if len(df) < 5:
        raise ValueError("Not enough historical earnings data to train models.")
        
    y = df["target"].map(target_map).values
    X = df[feature_cols].values
    
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    
    nb_model = GaussianNB()
    nb_model.fit(X_scaled, y)
    
    lr_model = LogisticRegression(max_iter=1000, random_state=42)
    lr_model.fit(X_scaled, y)
    
    nb_preds = nb_model.predict(X_scaled)
    lr_preds = lr_model.predict(X_scaled)
    
    # Calculate per-class accuracy
    def calc_per_class(y_true, y_pred):
        res = {}
        for k, v in target_map.items():
            idx = (y_true == v)
            if np.sum(idx) > 0:
                res[k] = float(np.sum(y_pred[idx] == v) / np.sum(idx))
            else:
                res[k] = 0.0
        return res
        
    nb_per_class = calc_per_class(y, nb_preds)
    lr_per_class = calc_per_class(y, lr_preds)
    
    per_class_accuracy = {
        "Beat": round((nb_per_class["Beat"] + lr_per_class["Beat"]) / 2, 2),
        "InLine": round((nb_per_class["InLine"] + lr_per_class["InLine"]) / 2, 2),
        "Miss": round((nb_per_class["Miss"] + lr_per_class["Miss"]) / 2, 2)
    }

    # Confusion Matrices (Beat, InLine, Miss -> 2, 1, 0)
    labels_order = [2, 1, 0]
    nb_cm = confusion_matrix(y, nb_preds, labels=labels_order).tolist()
    lr_cm = confusion_matrix(y, lr_preds, labels=labels_order).tolist()
    
    metrics = {
        "nb_accuracy": float(accuracy_score(y, nb_preds)),
        "lr_accuracy": float(accuracy_score(y, lr_preds)),
        "confusion_matrices": {
            "nb": nb_cm,
            "lr": lr_cm
        },
        "per_class_accuracy": per_class_accuracy
    }
    
    # Historical Performance Track Record
    hist = []
    for i in range(len(df)):
        row = df.iloc[i]
        d = pd.to_datetime(row["date"])
        q = f"Q{(d.month-1)//3 + 1} {d.year}"
        
        actual = row["target"]
        nb_p = inverse_map[nb_preds[i]]
        lr_p = inverse_map[lr_preds[i]]
        
        hist.append({
            "quarter": q,
            "date": row["date"],
            "actual": actual,
            "nb_predicted": nb_p,
            "lr_predicted": lr_p,
            "correct": (actual == nb_p or actual == lr_p),
            "stock_move_pct": float(row.get("post_earnings_return", 0.0)),
            "pre_earnings_return": float(row["pre_earnings_return"]),
            "features": row[feature_cols].values.tolist()
        })
        
    hist.sort(key=lambda x: x["date"], reverse=True)
    
    return nb_model, lr_model, scaler, inverse_map, metrics, hist

def predict_next_earnings(symbol: str, df: pd.DataFrame, nb_model, lr_model, scaler, hist: list) -> dict:
    """Predict the upcoming earnings shock using the last 10 days of data, with similarity matching."""
    if len(df) < 10:
        raise ValueError("Not enough data to extract 10 days of features.")
        
    last_10 = df.iloc[-10:]
    
    pre_earnings_return = (last_10.iloc[-1]["Close"] - last_10.iloc[0]["Close"]) / last_10.iloc[0]["Close"]
    pre_earnings_vol = last_10["return_1d"].std()
    price_to_sma20 = last_10.iloc[-1]["Close"] / last_10.iloc[-1]["SMA_20"]
    rsi_pre = last_10.iloc[-1]["RSI_14"]
    
    vol_first_5 = last_10.iloc[:5]["Volume"].mean()
    vol_last_5 = last_10.iloc[-5:]["Volume"].mean()
    volume_trend = vol_last_5 / vol_first_5 if vol_first_5 > 0 else 1.0
    
    bb_upper = last_10.iloc[-1]["BB_upper"]
    bb_lower = last_10.iloc[-1]["BB_lower"]
    close_price = last_10.iloc[-1]["Close"]
    bb_position = (close_price - bb_lower) / (bb_upper - bb_lower) if (bb_upper - bb_lower) > 0 else 0.5
    
    curr_features = [pre_earnings_return, pre_earnings_vol, price_to_sma20, rsi_pre, volume_trend, bb_position]
    X = np.array([curr_features])
    
    X_scaled = scaler.transform(X)
    
    nb_probs = nb_model.predict_proba(X_scaled)[0]
    lr_probs = lr_model.predict_proba(X_scaled)[0]
    avg_probs = (nb_probs + lr_probs) / 2
    
    nb_pred_idx = int(np.argmax(nb_probs))
    lr_pred_idx = int(np.argmax(lr_probs))
    final_pred_idx = int(np.argmax(avg_probs))
    
    inverse_map = {0: "Miss", 1: "InLine", 2: "Beat"}
    
    # Percentiles and Risk Flag
    train_f = np.array([h["features"] for h in hist]) if hist else np.array([curr_features])
    feature_names = ["RSI_pre", "volume_trend", "bb_position", "pre_earnings_return", "pre_earnings_vol", "price_to_sma20"]
    
    percentiles = {}
    risk_flag = False
    risk_reasons = []
    
    for i, name in enumerate(feature_names):
        vals = train_f[:, i]
        curr_val = curr_features[i]
        
        # Calculate percentile
        pct = sum(vals < curr_val) / len(vals) * 100 if len(vals) > 0 else 50
        p5 = np.percentile(vals, 5) if len(vals) > 0 else curr_val
        p95 = np.percentile(vals, 95) if len(vals) > 0 else curr_val
        
        percentiles[name] = {
            "current": float(curr_val),
            "percentile": round(pct),
            "typical_range": [round(float(p5), 3), round(float(p95), 3)]
        }
        
        if curr_val < p5 or curr_val > p95:
            risk_flag = True
            risk_reasons.append(f"{name} ({round(pct)}th pct)")
            
    # Cosine Similarity for Pattern Match
    similar_patterns = []
    if hist:
        for h in hist:
            # Add small epsilon to prevent identical zero vectors from breaking cosine
            try:
                sim = 1 - cosine(curr_features, h["features"])
                if np.isnan(sim): sim = 0
            except:
                sim = 0
                
            similar_patterns.append({
                "quarter": h["quarter"],
                "date": h["date"],
                "similarity": float(sim),
                "outcome": h["actual"],
                "pre_return": f"{h['pre_earnings_return']*100:+.1f}%",
                "post_return": f"{h['stock_move_pct']*100:+.1f}%"
            })
            
        similar_patterns.sort(key=lambda x: x["similarity"], reverse=True)
        similar_patterns = similar_patterns[:3]

    return {
        "prediction": inverse_map[final_pred_idx],
        "probabilities": {
            "Miss": float(avg_probs[0]),
            "InLine": float(avg_probs[1]),
            "Beat": float(avg_probs[2])
        },
        "nb_prediction": inverse_map[nb_pred_idx],
        "lr_prediction": inverse_map[lr_pred_idx],
        "model_agreement": (nb_pred_idx == lr_pred_idx),
        "confidence": float(np.max(avg_probs)),
        "similar_patterns": similar_patterns,
        "current_feature_percentiles": percentiles,
        "risk_flag": risk_flag,
        "risk_flag_reason": "Outliers detected: " + ", ".join(risk_reasons) if risk_flag else None,
        "features": {
            "pre_earnings_return": float(pre_earnings_return),
            "rsi_pre": float(rsi_pre),
            "volume_trend": float(volume_trend),
            "pre_earnings_vol": float(pre_earnings_vol),
            "price_to_sma20": float(price_to_sma20),
            "bb_position": float(bb_position)
        }
    }

def get_earnings_history_performance(symbol: str) -> list:
    """Load saved models/earnings_history_{symbol}.json and return historical performance."""
    import json
    from pathlib import Path
    p = Path("models") / f"earnings_history_{symbol}.json"
    if p.exists():
        with open(p, "r") as f:
            data = json.load(f)
            return data.get("historical_performance", [])
    return []
