import pandas as pd
import numpy as np
import joblib
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

def train_anomaly_model(df):
    """
    Train Isolation Forest model on stock data to detect anomalies.
    Returns the trained model and scaler.
    """
    features = ["return_1d", "volume_ratio", "ATR_14", "BB_width"]
    df_clean = df.dropna(subset=features).copy()
    X = df_clean[features]
    
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    
    model = IsolationForest(contamination=0.05, n_estimators=100, random_state=42)
    model.fit(X_scaled)
    
    return model, scaler

def detect_anomalies(df, model, scaler):
    """
    Detect anomalies in a historical dataframe.
    """
    features = ["return_1d", "volume_ratio", "ATR_14", "BB_width"]
    df_clean = df.dropna(subset=features).copy()
    X = df_clean[features]
    
    X_scaled = scaler.transform(X)
    preds = model.predict(X_scaled)
    scores = model.score_samples(X_scaled)
    
    df_clean["is_anomaly"] = (preds == -1)
    
    abs_scores = np.abs(scores)
    # Normalize anomaly_score to 0-1
    if abs_scores.max() - abs_scores.min() == 0:
        df_clean["anomaly_score"] = 0.0
    else:
        df_clean["anomaly_score"] = (abs_scores - abs_scores.min()) / (abs_scores.max() - abs_scores.min())
        
    def get_anomaly_type(row):
        if not row["is_anomaly"]:
            return "Normal"
        vol_surge = row["volume_ratio"] > 1.8
        price_spike = abs(row["return_1d"]) > 0.025
        if vol_surge and price_spike:
            return "Combined"
        elif vol_surge:
            return "Volume Surge"
        elif price_spike:
            return "Price Spike"
        else:
            return "Normal"
            
    df_clean["anomaly_type"] = df_clean.apply(get_anomaly_type, axis=1)
    
    return df_clean

def detect_live_tick(tick_features: dict, model, scaler):
    """
    Detect anomaly on a single tick.
    """
    features = ["return_1d", "volume_ratio", "ATR_14", "BB_width"]
    X = np.array([[tick_features[f] for f in features]])
    X_scaled = scaler.transform(X)
    
    pred = model.predict(X_scaled)[0]
    score = model.score_samples(X_scaled)[0]
    is_anomaly = (pred == -1)
    
    vol_surge = tick_features["volume_ratio"] > 1.8
    price_spike = abs(tick_features["return_1d"]) > 0.025
    
    typ = "Normal"
    if is_anomaly:
        if vol_surge and price_spike:
            typ = "Combined"
        elif vol_surge:
            typ = "Volume Surge"
        elif price_spike:
            typ = "Price Spike"
            
    # For a single tick, normalize using a generic heuristic (since we don't have min/max context)
    # score is typically around -0.4 to -0.8 for anomalies.
    # We will just return an absolute relative value or cap it to 1.0.
    normalized_score = min(abs(score), 1.0)
            
    return {
        "is_anomaly": bool(is_anomaly),
        "score": float(normalized_score),
        "type": typ
    }
