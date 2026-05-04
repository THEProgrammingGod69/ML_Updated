# Earnings Shock Predictor — Technical & ML Documentation

## Overview
The **Earnings Shock Predictor** is a professional-grade quantitative tool designed to forecast how a stock will react to its upcoming earnings report. By analyzing the market behavior (price momentum, volatility, volume trends) in the weeks *leading up* to the earnings date, the system predicts whether the outcome will be a **Beat**, **InLine**, or **Miss**. 

This feature mimics institutional-grade analytical dashboards (like a Bloomberg Terminal), providing not just a prediction, but deep explainability through historical pattern matching, outlier detection, and strict model evaluation metrics.

---

## Machine Learning Concepts & Algorithms Used

### 1. Classification Models
We employ two distinct classification algorithms to create a dual-model consensus system:

*   **Gaussian Naive Bayes (`GaussianNB`)**: 
    *   **Concept**: A probabilistic classifier based on Bayes' Theorem. It assumes that all features are independent of each other (the "naive" assumption) and that continuous features follow a Gaussian (normal) distribution.
    *   **Why we use it**: It is extremely fast and robust to noise. It's excellent at capturing the broad, general distributions of how "Beat" setups look compared to "Miss" setups.
*   **Logistic Regression (`LogisticRegression`)**:
    *   **Concept**: A discriminative model that calculates the probability of a class using a logistic (sigmoid/softmax) function. It learns the exact linear boundaries (weights) between features.
    *   **Why we use it**: Unlike Naive Bayes, it accounts for correlations between features. It provides highly calibrated probability scores, making our "Confidence" metrics reliable.

### 2. Pattern Matching via Cosine Similarity
*   **Concept**: Cosine similarity measures the cosine of the angle between two multi-dimensional vectors. A value of 1 means the vectors point in the exact same direction (identical patterns), while 0 means they are orthogonal (unrelated).
*   **Application**: We convert the current stock's pre-earnings features (RSI, Volatility, Returns, etc.) into a vector. We then calculate the cosine similarity against *every historical earnings quarter* in our dataset. The system returns the top 3 most similar historical setups (e.g., "This looks 94% similar to Q3 2021").

### 3. Outlier Detection (Feature Percentiles)
*   **Concept**: Statistical percentiles indicate the relative standing of a value within a dataset. 
*   **Application**: We compute the historical 5th and 95th percentiles for every feature. If the stock's current pre-earnings volatility or RSI falls outside these bounds, the system flags it as an "Anomalous Setup," warning the user of extreme, unpredictable market conditions.

### 4. Model Evaluation (Confusion Matrices)
*   **Concept**: A Confusion Matrix is a table used to describe the performance of a classification model. It shows the True Positives, False Positives, True Negatives, and False Negatives.
*   **Application**: We calculate a 3x3 matrix for (Beat, InLine, Miss). This allows the frontend to display exactly *where* the model makes mistakes (e.g., "The model predicted Beat 10 times, but 3 of those were actually Misses"). We also derive the `per_class_accuracy` from this matrix.

---

## Code Architecture & File Changes

The implementation spans across the entire full-stack architecture:

### 1. Python ML Microservice
**File**: `ml-service/src/earnings_predictor.py`
*   **`train_earnings_models()`**: Enhanced to not only fit the Naive Bayes and Logistic Regression models but to use `sklearn.metrics.confusion_matrix` to generate the 3x3 evaluation grids and calculate `per_class_accuracy`.
*   **`predict_next_earnings()`**: Upgraded to execute the `scipy.spatial.distance.cosine` distance calculations for the pattern matching engine. Also calculates the 5th and 95th percentiles of the training set to identify current risk flags.

**File**: `ml-service/app.py`
*   **Endpoints Modified**: 
    *   `POST /earnings/train/{symbol}`: Saves the newly generated metrics and historical performance arrays into a permanent `.json` blob alongside the `.pkl` models.
    *   `GET /earnings/predict/{symbol}`: Triggers auto-training if models are missing, and serves the expanded payload containing similarity matches and percentiles.
    *   `GET /earnings/history/{symbol}`: **[NEW]** A dedicated endpoint specifically for retrieving the model's historical track record and confusion matrices without re-running predictions.

### 2. Express Backend Proxy
**File**: `backend/src/routes/earningsRoutes.js`
*   **Changes**: Added the `router.get('/history/:symbol')` proxy route. This securely bridges the React frontend to the FastAPI microservice's new history endpoint.

### 3. React Frontend
**File**: `frontend/src/pages/EarningsPredictor.jsx`
*   **Changes**: Completely rewritten from a basic panel into a dark-themed, 4-section professional layout.
    1.  **Header**: Features a live countdown timer calculating the exact days until the next earnings release.
    2.  **Probability Window**: Uses `framer-motion` to animate the probability distribution bars dynamically based on the ML confidence scores.
    3.  **Pattern Recognition**: Renders the nearest historical neighbors and feature percentile bars, highlighting risk flags in red.
    4.  **Track Record Grid**: A dense, interactive visual matrix mapping the last 12 quarters of predictions vs. actual outcomes, along with a togglable 3x3 visual Confusion Matrix.

---

## Data Flow Summary
1.  **User Input**: User selects a ticker (e.g., AAPL) on the frontend.
2.  **Parallel Fetching**: The frontend makes concurrent requests to `/predict` (for current forecast) and `/history` (for past track record).
3.  **Proxy Routing**: The Node.js/Express backend forwards these to FastAPI.
4.  **ML Execution**: 
    *   If models exist, it loads them. If not, it pulls `yfinance` data, builds the dataset, and trains the models on the fly.
    *   Calculates predictions, cosine similarity, and percentiles.
5.  **Visualization**: Data is returned to React and rendered into the animated probability bars and performance grids.
