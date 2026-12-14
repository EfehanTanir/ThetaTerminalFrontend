# ThetaPane Terminal Frontend (`terminal.thetapane.com`)

Institutional multi-asset portfolio risk & model validation terminal frontend built with the exact **ThetaPane** design system (`Geist` + `Geist Mono`, Dark/Light theme synced via `qp-theme`, instant `TR` / `EN` bilingual switcher, zero external framework dependencies, Cloudflare Pages ready).

## Included Modules

1. **Persistent Multi-Asset Portfolio Builder (Left Rail)**:
   - Add any BIST (`.IS`), US, EU, TEFAS, or macro ticker + `%` weight.
   - 4 preset institutional templates, notional capital + base currency (`TRY ₺`, `USD $`, `EUR €`), `%100'e Tamamla` (Normalize) & `Eşit Dağıt (1/N)`, live sliders, and Effective Number of Bets (`ENB`).
   - Every analytical view runs across the joint covariance-weighted portfolio vector (`w'Σw`).
2. **`01` Volatilite & Korelasyon**:
   - Historical Annualized Volatility vs. RiskMetrics **EWMA Volatility** (`λ = 0.94 / 0.90 / 0.97`) dual-line regime chart.
   - **Max Drawdown** & Underwater Drawdown curve, **Portfolio Beta**, **Sharpe & Sortino** ratios, Skewness, Excess Kurtosis, and dynamic `N × N` **Cross-Asset Correlation Matrix** heatmap.
3. **`02` VaR & FRTB Expected Shortfall**:
   - Side-by-side **Historical Simulation**, **Parametric (Variance-Covariance)**, and **Monte Carlo (10,000 Paths · Student-t ν=5)**.
   - Benchmarks **99% VaR** directly alongside **97.5% Expected Shortfall (FRTB standard)** across `1D` and `10D` horizons, with an interactive Return Density & Left-Tail cutoff SVG chart.
4. **`03` Backtesting & Model Doğrulama**:
   - **Basel Traffic Light** (`0–4` Green `k=3.00`, `5–9` Yellow `+0.40..+0.85`, `10+` Red `k=4.00`).
   - **Kupiec POF (`LR_uc`)** unconditional coverage test (`χ²(1) = 3.841`) & **Christoffersen (`LR_ind`, `LR_cc`)** Markov transition matrix independence test (`n₀₀, n₀₁, n₁₀, n₁₁`).
   - 250-day realized portfolio P&L vs. dynamic 99% VaR envelope chart + tri-model scorecard.
5. **`04` Stres Testi**:
   - **2008 Global Financial Crisis**, **March 2020 COVID-19 Liquidity Shock**, **2022 Global Rate Shock**, and **Custom User Scenario** factor sliders (Global Equities, BIST XU100, Yield Curve bps, FX shock, Stress Correlation compression `ρ → 1`).
6. **`05` Risk Katkısı (Euler Component VaR)**:
   - Explicit concentration callout (*"Portföy riskinin %XX.X'i YYY pozisyonundan geliyor"*), Capital Weight vs. `% Component VaR` dual comparison bars, **Component VaR**, **Marginal VaR**, and **Incremental VaR** breakdown.
7. **`06` Metodoloji**:
   - Mathematical formulas, statistical assumptions, **6 real-world failure modes** (where models break down, including crisis `ρ → 1`, Ghost Effect, and BIST `±10%` price limits), and market-data clock alignment + FastAPI JSON contract (`⌘K` or topbar API badge).

## Deploying to `terminal.thetapane.com` (Cloudflare Pages)

Upload `Thetaterminalfrontend/` directly as a Cloudflare Pages static project (no build step required; output directory `/`) and bind custom domain `terminal.thetapane.com`.
