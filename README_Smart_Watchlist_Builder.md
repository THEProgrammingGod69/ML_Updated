# Smart Watchlist Builder — Technical & Quant Documentation

## Overview
The **Smart Watchlist Builder** transforms a standard stock watchlist into a professional **Quantitative Portfolio Construction Tool**. It allows analysts to interactively assign weights to selected stocks, analyze correlation risks, and mathematically optimize the portfolio to maximize risk-adjusted returns (Sharpe Ratio) or minimize absolute risk (Volatility).

This feature integrates Modern Portfolio Theory (MPT) directly into the UI, complete with Monte Carlo simulations, SLSQP mathematical optimization, and historical backtesting against the S&P 500 (SPY).

---

## Machine Learning & Quantitative Concepts Used

### 1. Modern Portfolio Theory (Markowitz Efficient Frontier)
*   **Concept**: Introduced by Harry Markowitz, MPT proves that an investor can construct a portfolio of multiple assets that will maximize expected return for a given level of risk, provided the assets are not perfectly correlated. The curve plotting these optimal portfolios is the **Efficient Frontier**.
*   **Monte Carlo Simulation**: We generate 300 portfolios using entirely random weights. By plotting these on a risk (volatility) vs. return scatter plot, the shape of the Efficient Frontier becomes visible.
*   **SLSQP Optimization (`scipy.optimize.minimize`)**: 
    *   While random simulation is good for visualization, we need the *exact* mathematical optimum.
    *   We use **Sequential Least Squares Programming (SLSQP)**, an advanced optimization algorithm capable of handling constraints.
    *   **Constraints**: $\sum weights = 1$ (weights must sum to 100%) and $0 \le weight \le 1$ (no short selling).
    *   **Objective Functions**: We run the optimizer twice: once to minimize the portfolio's standard deviation (Min Risk), and once to maximize the Sharpe Ratio (Best Risk-Adjusted Return).

### 2. Backtesting Metrics
When running the historical backtest, the system computes standard hedge-fund performance metrics:
*   **Alpha**: The excess return of the portfolio relative to the benchmark (SPY). Positive alpha means the portfolio "beat the market."
*   **Beta**: The systematic risk. Calculated as the covariance between the portfolio and the benchmark, divided by the variance of the benchmark. A Beta of 1.2 means the portfolio is 20% more volatile than the broader market.
*   **Sharpe Ratio**: $\frac{Return - RiskFreeRate}{Volatility}$. It measures how much excess return you are receiving for the extra volatility you endure. A Sharpe > 1.0 is generally considered excellent.
*   **Maximum Drawdown**: The largest percentage drop from a peak to a trough during the backtest period. It is the ultimate measure of worst-case scenario risk.
*   **Calmar Ratio**: Annualized Return divided by Maximum Drawdown. A measure of return relative to extreme downside risk.

### 3. K-Means Clustering & Correlation (From Base Logic)
*   **K-Means Regime Safety**: The baseline portfolio score relies on a pre-trained K-Means clustering algorithm that identifies the current "Market Regime." If the portfolio holds stocks currently classified in a "Trending Bear" regime, the safety score drops.
*   **Pearson Correlation**: The system calculates a full covariance/correlation matrix. Highly correlated stocks (>0.7) trigger diversification warnings.

---

## Code Architecture & File Changes

### 1. Python ML Microservice
**File**: `ml-service/src/portfolio_builder.py`
*   **`compute_portfolio_metrics()`**: Modified the core scoring engine to accept a custom `weights_dict`. If provided, the system calculates the portfolio's expected volatility using the weighted sum of the underlying assets rather than assuming a simple $1/N$ equal split.
*   **`compute_efficient_frontier()`**: **[NEW]** Executes the core quantitative math. Runs the `numpy.random` Monte Carlo simulation and utilizes `scipy.optimize.minimize` to mathematically solve for the `min_vol_portfolio` and `max_sharpe_portfolio`.
*   **`backtest_portfolio()`**: **[NEW]** Takes the user's weights and the historical `universe_returns_df`, computes the daily cumulative compounding vector, calculates Alpha/Beta/Sharpe/Drawdown, and returns the time-series curve.

**File**: `ml-service/app.py`
*   **Endpoints Modified/Added**:
    *   `POST /builder/score`: Updated to extract `weights` from the JSON payload and pass it to the metric engine.
    *   `POST /builder/frontier`: **[NEW]** Accepts a list of symbols, triggers the optimization engine, and returns the frontier points and optimal weight vectors.
    *   `POST /builder/backtest`: **[NEW]** Accepts symbols, weights, and a benchmark ("SPY"), triggering the historical simulator.

### 2. Express Backend Proxy
**File**: `backend/src/routes/builderRoutes.js`
*   **Changes**: Added `router.post('/frontier')` and `router.post('/backtest')` to safely expose the new ML endpoints to the frontend.

### 3. React Frontend
**File**: `frontend/src/pages/SmartBuilder.jsx`
*   **Changes**: The entire page was rebuilt from a single view into a complex **3-tab application state**:
    1.  **Tab 1 (Portfolio Canvas)**: Added custom weight sliders beneath every selected stock. Implemented complex auto-balancing state logic: if you lock AAPL at 40% and increase MSFT, all other unlocked stocks decrease proportionally to ensure the sum is exactly 100%. Added a JSON Export feature.
    2.  **Tab 2 (Efficient Frontier)**: Implemented a highly customized `Recharts ScatterChart` plotting the 300 simulated portfolios, color-coded by Sharpe ratio (Red/Amber/Green). Placed distinct SVG markers (Stars, Diamonds) for the algorithmically optimal portfolios. Includes 1-click "Apply" buttons to push these optimal weights back to Tab 1.
    3.  **Tab 3 (Backtest)**: Renders a dual-line `LineChart` tracking the portfolio vs. SPY, and a red `AreaChart` tracking historical drawdowns. Features dynamic, plain-English interpretation logic (e.g., analyzing the Alpha and Sharpe to tell the user if their portfolio "significantly outperformed" or "underperformed").

---

## Data Flow Summary
1.  **Canvas Construction**: User selects stocks and adjusts weight sliders. The UI auto-normalizes the weights to 100%.
2.  **Real-Time Scoring**: Changing any weight triggers an API call through Express to FastAPI (`/score`), which recalculates portfolio volatility and diversification based on the exact weight matrix.
3.  **Optimization**: Clicking "Run Analysis" on Tab 2 triggers `/frontier`. The Python engine runs Scipy optimizers and returns the optimal weights. The user can click "Apply" to immediately update the React state with the optimized vectors.
4.  **Simulation**: Clicking "Run Backtest" on Tab 3 triggers `/backtest`. The Python engine simulates the historical compounding, returning the exact performance curve and quantitative metrics rendered on the charts.
