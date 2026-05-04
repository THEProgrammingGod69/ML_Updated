import json
import numpy as np
import pandas as pd
from src.config import MODELS_DIR

def compute_feature_attribution(model, X_single, scaler, feature_cols, baseline_pred=None, is_classifier=True):
    """
    Computes permutation-based local attribution.
    X_single: shape (1, n_features), normalized numpy array.
    """
    # Load feature stats for bounds
    stats_path = MODELS_DIR / "feature_stats.json"
    feature_stats = {}
    if stats_path.exists():
        feature_stats = json.loads(stats_path.read_text(encoding="utf-8"))

    # Unscaled values
    X_unscaled = scaler.inverse_transform(X_single)[0]
    
    # Base prediction
    if is_classifier:
        base_score = float(model.predict_proba(X_single)[0, 2]) # 2 corresponds to BUY
        # Need actual prediction string.
        # Let's check argmax.
        pred_idx = int(np.argmax(model.predict_proba(X_single)[0]))
        # 0=SELL, 1=HOLD, 2=BUY
        pred_str = "BUY" if pred_idx == 2 else "SELL" if pred_idx == 0 else "HOLD"
    else:
        base_score = float(model.predict(X_single)[0])
        pred_str = str(round(base_score, 4))
        
    attributions = []
    
    for i, col in enumerate(feature_cols):
        # We perturb the NORMALIZED array by +/- 0.5 directly (which is +/- 0.5 std)
        X_plus = X_single.copy()
        X_minus = X_single.copy()
        
        X_plus[0, i] += 0.5
        X_minus[0, i] -= 0.5
        
        if is_classifier:
            pred_plus = model.predict_proba(X_plus)[0, 2]
            pred_minus = model.predict_proba(X_minus)[0, 2]
        else:
            pred_plus = model.predict(X_plus)[0]
            pred_minus = model.predict(X_minus)[0]
            
        attr = float((pred_plus - pred_minus) / 2)
        
        val = float(X_unscaled[i])
        
        # Calculate 0-1 normalized_value
        norm_val = 0.5
        if col in feature_stats:
            cmin = feature_stats[col]["min"]
            cmax = feature_stats[col]["max"]
            if cmax > cmin:
                norm_val = (val - cmin) / (cmax - cmin)
                norm_val = max(0.0, min(1.0, norm_val))
                
        attributions.append({
            "feature": col,
            "value": round(val, 3),
            "attribution": round(attr, 4),
            "direction": "positive" if attr >= 0 else "negative",
            "normalized_value": round(norm_val, 3)
        })
        
    attributions.sort(key=lambda x: abs(x["attribution"]), reverse=True)
    
    # Calculate an approximate base_score without features if requested, 
    # but the prompt says baseline_pred=None. We will just use the model's base probability output as final_score
    # Wait, the prompt says:
    # "base_score": float, "final_score": float
    # In SHAP, final_score = base_score + sum(attributions).
    # Here, let's say base_score is the mean of predictions across training set.
    # Since we don't have it, we can approximate: base_score = final_score - sum(attributions)
    
    sum_attr = sum(a["attribution"] for a in attributions)
    final_score = base_score
    calc_base = final_score - sum_attr
    
    return {
        "prediction": pred_str,
        "base_score": round(calc_base, 4),
        "final_score": round(final_score, 4),
        "attributions": attributions
    }

def compute_whatif_prediction(feature_overrides: dict, model, scaler, feature_cols, is_classifier=True):
    stats_path = MODELS_DIR / "feature_stats.json"
    if stats_path.exists():
        feature_stats = json.loads(stats_path.read_text(encoding="utf-8"))
    else:
        feature_stats = {}
        
    X_unscaled = []
    for col in feature_cols:
        if col in feature_overrides:
            X_unscaled.append(feature_overrides[col])
        elif col in feature_stats:
            X_unscaled.append(feature_stats[col]["median"])
        else:
            X_unscaled.append(0.0)
            
    X_single = scaler.transform([X_unscaled])
    
    return compute_feature_attribution(model, X_single, scaler, feature_cols, is_classifier=is_classifier)

def get_feature_ranges():
    stats_path = MODELS_DIR / "feature_stats.json"
    if stats_path.exists():
        return json.loads(stats_path.read_text(encoding="utf-8"))
    return {}
