/**
 * ThetaPane Terminal (`terminal test`) — Portable Client-Side Quant Preview Adapter
 * Self-contained inside `terminal test/` with zero external dependencies.
 * Preserves Euler Component VaR additivity (Σ cVaR_i = VaR_p) and exact 250D
 * Kupiec / Christoffersen Markov likelihood ratios on illustrative return paths.
 */
(function () {
  "use strict";

  const PALETTE = [
    "#2563eb",
    "#0f172a",
    "#059669",
    "#e11d48",
    "#7c3aed",
    "#d97706",
    "#0891b2",
    "#4f46e5"
  ];

  const ASSET_DB = {
    "THYAO.IS": {
      name: "Türk Hava Yolları",
      market: "BIST 30 · TRY",
      annVol: 0.385,
      ewmaRatio: 1.09,
      annRet: 0.24,
      skew: -0.42,
      kurt: 2.15,
      betaXU100: 1.14,
      betaSPX: 0.48,
      factors: [0.38, 0.86, 0.15, -0.18, -0.05, 0.32],
      crises: { gfc2008: -0.54, covid2020: -0.46, rates2022: 0.18 }
    },
    "ASELS.IS": {
      name: "Aselsan Elektronik",
      market: "BIST 30 · TRY",
      annVol: 0.362,
      ewmaRatio: 1.04,
      annRet: 0.22,
      skew: -0.24,
      kurt: 1.75,
      betaXU100: 0.96,
      betaSPX: 0.31,
      factors: [0.22, 0.82, 0.24, -0.12, 0.08, 0.25],
      crises: { gfc2008: -0.41, covid2020: -0.24, rates2022: 0.14 }
    },
    "GARAN.IS": {
      name: "Garanti BBVA",
      market: "BIST BANK · TRY",
      annVol: 0.445,
      ewmaRatio: 1.16,
      annRet: 0.26,
      skew: -0.58,
      kurt: 2.85,
      betaXU100: 1.32,
      betaSPX: 0.52,
      factors: [0.42, 0.91, 0.05, -0.36, -0.12, -0.28],
      crises: { gfc2008: -0.63, covid2020: -0.38, rates2022: -0.12 }
    },
    "TUPRS.IS": {
      name: "Tüpraş Rafineri",
      market: "BIST 30 · TRY",
      annVol: 0.348,
      ewmaRatio: 0.98,
      annRet: 0.21,
      skew: -0.31,
      kurt: 1.62,
      betaXU100: 1.02,
      betaSPX: 0.44,
      factors: [0.36, 0.79, 0.04, -0.08, 0.14, 0.28],
      crises: { gfc2008: -0.48, covid2020: -0.39, rates2022: 0.22 }
    },
    "BIMAS.IS": {
      name: "BİM Mağazalar",
      market: "BIST 30 · TRY",
      annVol: 0.285,
      ewmaRatio: 0.93,
      annRet: 0.19,
      skew: -0.14,
      kurt: 1.18,
      betaXU100: 0.74,
      betaSPX: 0.25,
      factors: [0.18, 0.68, 0.02, -0.09, 0.05, 0.12],
      crises: { gfc2008: -0.27, covid2020: -0.11, rates2022: 0.09 }
    },
    "NVDA": {
      name: "NVIDIA Corp.",
      market: "NASDAQ · USD",
      annVol: 0.468,
      ewmaRatio: 1.14,
      annRet: 0.34,
      skew: -0.39,
      kurt: 2.42,
      betaXU100: 0.41,
      betaSPX: 1.68,
      factors: [0.82, 0.22, 0.95, -0.48, -0.06, 0.45],
      crises: { gfc2008: -0.68, covid2020: -0.29, rates2022: -0.50 }
    },
    "AAPL": {
      name: "Apple Inc.",
      market: "NASDAQ · USD",
      annVol: 0.264,
      ewmaRatio: 0.96,
      annRet: 0.18,
      skew: -0.25,
      kurt: 1.35,
      betaXU100: 0.32,
      betaSPX: 1.18,
      factors: [0.85, 0.21, 0.78, -0.31, -0.02, 0.42],
      crises: { gfc2008: -0.47, covid2020: -0.26, rates2022: -0.27 }
    },
    "MSFT": {
      name: "Microsoft Corp.",
      market: "NASDAQ · USD",
      annVol: 0.252,
      ewmaRatio: 0.95,
      annRet: 0.19,
      skew: -0.22,
      kurt: 1.28,
      betaXU100: 0.30,
      betaSPX: 1.12,
      factors: [0.84, 0.20, 0.80, -0.30, 0.0, 0.42],
      crises: { gfc2008: -0.44, covid2020: -0.23, rates2022: -0.28 }
    },
    "SPY": {
      name: "S&P 500 ETF",
      market: "NYSE · USD",
      annVol: 0.178,
      ewmaRatio: 0.97,
      annRet: 0.135,
      skew: -0.48,
      kurt: 1.92,
      betaXU100: 0.34,
      betaSPX: 1.0,
      factors: [0.96, 0.28, 0.58, -0.26, -0.04, 0.40],
      crises: { gfc2008: -0.51, covid2020: -0.34, rates2022: -0.19 }
    },
    "SAP.DE": {
      name: "SAP SE",
      market: "XETRA · EUR",
      annVol: 0.246,
      ewmaRatio: 0.99,
      annRet: 0.16,
      skew: -0.28,
      kurt: 1.44,
      betaXU100: 0.36,
      betaSPX: 0.88,
      factors: [0.78, 0.31, 0.66, -0.27, 0.02, 0.38],
      crises: { gfc2008: -0.43, covid2020: -0.27, rates2022: -0.23 }
    },
    "TLT": {
      name: "20+ Yr US Treasury",
      market: "NASDAQ · USD",
      annVol: 0.165,
      ewmaRatio: 1.06,
      annRet: 0.055,
      skew: 0.12,
      kurt: 0.95,
      betaXU100: -0.08,
      betaSPX: -0.22,
      factors: [-0.22, -0.10, -0.15, -0.94, 0.36, 0.35],
      crises: { gfc2008: 0.29, covid2020: 0.21, rates2022: -0.31 }
    },
    "GLD": {
      name: "SPDR Gold Trust",
      market: "NYSE · USD",
      annVol: 0.154,
      ewmaRatio: 1.02,
      annRet: 0.115,
      skew: 0.18,
      kurt: 1.12,
      betaXU100: -0.11,
      betaSPX: 0.07,
      factors: [0.06, -0.12, 0.04, -0.32, 0.95, 0.46],
      crises: { gfc2008: 0.05, covid2020: 0.04, rates2022: -0.01 }
    },
    "PPF-TR": {
      name: "TEFAS Para Piyasası Fonu",
      market: "TEFAS · TRY",
      annVol: 0.024,
      ewmaRatio: 0.92,
      annRet: 0.42,
      skew: 0.05,
      kurt: 0.10,
      betaXU100: 0.01,
      betaSPX: 0.0,
      factors: [0.01, 0.03, 0.0, 0.08, 0.02, -0.05],
      crises: { gfc2008: 0.04, covid2020: 0.02, rates2022: 0.05 }
    }
  };

  const PRESETS = {
    bistGlobal: [
      { ticker: "THYAO.IS", weight: 25 },
      { ticker: "ASELS.IS", weight: 18 },
      { ticker: "NVDA", weight: 20 },
      { ticker: "SAP.DE", weight: 15 },
      { ticker: "GLD", weight: 12 },
      { ticker: "PPF-TR", weight: 10 }
    ],
    bist30: [
      { ticker: "THYAO.IS", weight: 24 },
      { ticker: "GARAN.IS", weight: 22 },
      { ticker: "TUPRS.IS", weight: 20 },
      { ticker: "ASELS.IS", weight: 18 },
      { ticker: "BIMAS.IS", weight: 16 }
    ],
    usTech: [
      { ticker: "NVDA", weight: 30 },
      { ticker: "MSFT", weight: 25 },
      { ticker: "AAPL", weight: 20 },
      { ticker: "SPY", weight: 15 },
      { ticker: "TLT", weight: 10 }
    ],
    allWeather: [
      { ticker: "SPY", weight: 28 },
      { ticker: "BIMAS.IS", weight: 16 },
      { ticker: "TLT", weight: 22 },
      { ticker: "GLD", weight: 20 },
      { ticker: "PPF-TR", weight: 14 }
    ]
  };

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function getProfile(rawTicker) {
    const sym = String(rawTicker || "").trim().toUpperCase();
    if (ASSET_DB[sym]) return Object.assign({ ticker: sym }, ASSET_DB[sym]);
    const h = hashString(sym);
    const isBist = sym.endsWith(".IS");
    const isEu = sym.endsWith(".DE") || sym.endsWith(".AS");
    return {
      ticker: sym,
      name: isBist ? `${sym.replace(".IS", "")} Payı` : `${sym} Equity`,
      market: isBist ? "BIST · TRY" : isEu ? "XETRA · EUR" : "GLOBAL · USD",
      annVol: 0.23 + (h % 220) / 1000,
      ewmaRatio: 0.96 + (h % 20) / 100,
      annRet: 0.15 + (h % 14) / 100,
      skew: -0.22 - (h % 32) / 100,
      kurt: 1.25 + (h % 140) / 100,
      betaXU100: isBist ? 0.88 + (h % 40) / 100 : 0.32,
      betaSPX: isBist ? 0.42 : 0.92 + (h % 45) / 100,
      factors: isBist ? [0.34, 0.82, 0.14, -0.20, 0.0, 0.22] : [0.82, 0.24, 0.56, -0.28, 0.0, 0.38],
      crises: {
        gfc2008: -(0.38 + (h % 20) / 100),
        covid2020: -(0.23 + (h % 18) / 100),
        rates2022: isBist ? 0.07 : -(0.19 + (h % 18) / 100)
      }
    };
  }

  function pairCorr(a, b) {
    if (a.ticker === b.ticker) return 1.0;
    let dot = 0, na = 0, nb = 0;
    for (let k = 0; k < a.factors.length; k++) {
      dot += a.factors[k] * b.factors[k];
      na += a.factors[k] * a.factors[k];
      nb += b.factors[k] * b.factors[k];
    }
    return Math.max(-0.45, Math.min(0.89, (dot / (Math.sqrt(na * nb) + 1e-9)) * 0.78));
  }

  function createRng(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function randNorm(rng) {
    const u1 = Math.max(1e-7, rng());
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * rng());
  }

  function erfApprox(x) {
    const sign = x >= 0 ? 1 : -1;
    const ax = Math.abs(x);
    const t = 1.0 / (1.0 + 0.3275911 * ax);
    const y =
      1.0 -
      (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
        0.254829592) *
        t) *
        Math.exp(-ax * ax);
    return sign * y;
  }

  function chi2P(stat, df) {
    if (stat <= 0) return 1.0;
    return df === 1
      ? Math.max(0.0001, 1.0 - erfApprox(Math.sqrt(stat / 2.0)))
      : Math.max(0.0001, Math.exp(-stat / 2.0));
  }

  function evalBacktest(returns, varEnv) {
    const T = returns.length;
    const hits = returns.map((r, i) => (r < -varEnv[i] ? 1 : 0));
    const x = hits.reduce((a, b) => a + b, 0);
    const p = 0.01;
    const pHat = Math.min(0.999, Math.max(1e-6, x / T));

    const logNull = (T - x) * Math.log(1 - p) + x * Math.log(p);
    const logAlt = x === 0 ? 0 : (T - x) * Math.log(1 - pHat) + x * Math.log(pHat);
    const lrUc = Math.max(0, -2 * (logNull - logAlt));
    const pValUc = chi2P(lrUc, 1);

    let n00 = 0, n01 = 0, n10 = 0, n11 = 0;
    for (let t = 1; t < T; t++) {
      const a = hits[t - 1], b = hits[t];
      if (a === 0 && b === 0) n00++;
      else if (a === 0 && b === 1) n01++;
      else if (a === 1 && b === 0) n10++;
      else n11++;
    }

    const pi0 = n00 + n01 > 0 ? n01 / (n00 + n01) : 0;
    const pi1 = n10 + n11 > 0 ? n11 / (n10 + n11) : 0;
    const pi = (n01 + n11) / Math.max(1, n00 + n01 + n10 + n11);
    const term = (c, pr) => (c === 0 ? 0 : c * Math.log(Math.max(1e-9, pr)));

    const lrInd = Math.max(
      0,
      -2 *
        (term(n00 + n10, 1 - pi) +
          term(n01 + n11, pi) -
          (term(n00, 1 - pi0) + term(n01, pi0) + term(n10, 1 - pi1) + term(n11, pi1)))
    );
    const pValInd = chi2P(lrInd, 1);
    const lrCc = lrUc + lrInd;
    const pValCc = chi2P(lrCc, 2);

    let zone = "green", plus = 0.0;
    if (x >= 10) {
      zone = "red";
      plus = 1.0;
    } else if (x >= 5) {
      zone = "yellow";
      plus = ({ 5: 0.4, 6: 0.5, 7: 0.65, 8: 0.75, 9: 0.85 })[x] || 0.5;
    }

    return {
      T,
      breaches: x,
      obsRatePct: (x / T) * 100,
      hits,
      lrUc,
      pValUc,
      passUc: lrUc < 3.841,
      n00,
      n01,
      n10,
      n11,
      lrInd,
      pValInd,
      passInd: lrInd < 3.841,
      lrCc,
      pValCc,
      passCc: lrCc < 5.991,
      zone,
      multiplier: (3.0 + plus).toFixed(2),
      plusFactor: plus.toFixed(2)
    };
  }

  function compute(state) {
    const list = state.positions.length ? state.positions : PRESETS.bistGlobal;
    const rawSum = list.reduce((s, p) => s + Math.max(0, Number(p.weight) || 0), 0);
    const safeSum = rawSum > 0 ? rawSum : 100;

    const assets = list.map((p, idx) => {
      const prof = getProfile(p.ticker);
      const rw = Math.max(0, Number(p.weight) || 0);
      return Object.assign({}, prof, {
        rawWeight: rw,
        w: rawSum > 0 ? rw / safeSum : 1 / list.length,
        color: PALETTE[idx % PALETTE.length]
      });
    });

    const N = assets.length;
    const lambdaNum = Number(state.lambda) || 0.94;
    const lambdaSens = 1 + (0.94 - lambdaNum) * 1.45;
    const horizonDays = Number(state.horizon) || 1;
    const sqrtH = Math.sqrt(horizonDays);
    const windowDays = Number(state.lookback) || 252;
    const winScale = windowDays === 500 ? 1.03 : windowDays === 1000 ? 1.07 : 1.0;

    const corr = Array.from({ length: N }, () => Array(N).fill(0));
    const covAnn = Array.from({ length: N }, () => Array(N).fill(0));
    const covEwma = Array.from({ length: N }, () => Array(N).fill(0));

    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const rho = pairCorr(assets[i], assets[j]);
        corr[i][j] = rho;
        const vi = assets[i].annVol * winScale;
        const vj = assets[j].annVol * winScale;
        covAnn[i][j] = rho * vi * vj;
        covEwma[i][j] = rho * (vi * assets[i].ewmaRatio * lambdaSens) * (vj * assets[j].ewmaRatio * lambdaSens);
      }
    }

    let portVar = 0, portEwmaVar = 0, portRet = 0, portSkew = 0, portKurt = 0, portBeta = 0, sumVol = 0;
    for (let i = 0; i < N; i++) {
      const wi = assets[i].w;
      portRet += wi * assets[i].annRet;
      portSkew += wi * assets[i].skew;
      portKurt += wi * assets[i].kurt;
      sumVol += wi * assets[i].annVol * winScale;
      portBeta += wi * (state.benchmark === "SPX" ? assets[i].betaSPX : assets[i].betaXU100);
      for (let j = 0; j < N; j++) {
        portVar += wi * assets[j].w * covAnn[i][j];
        portEwmaVar += wi * assets[j].w * covEwma[i][j];
      }
    }

    const histVol = Math.sqrt(Math.max(1e-8, portVar));
    const ewmaVol = Math.sqrt(Math.max(1e-8, portEwmaVar));
    const dailyVol = histVol / Math.sqrt(252);
    const dailyEwma = ewmaVol / Math.sqrt(252);
    const dailyMean = portRet / 252;
    const divBenefitPct = Math.max(0, (1 - histVol / Math.max(1e-6, sumVol)) * 100);

    const excessRet = Math.max(0.02, portRet - 0.045);
    const sharpe = excessRet / histVol;
    const sortino = excessRet / (histVol * (0.68 + Math.max(0, -portSkew) * 0.14));

    const seedKey = assets.map((a) => `${a.ticker}:${Math.round(a.w * 1000)}`).join("|") + `|${windowDays}`;
    const rng = createRng(hashString(seedKey));
    const volHistSeries = [], volEwmaSeries = [], ddSeries = [];
    let cum = 1, peak = 1, maxDd = 0, runVar = dailyVol * dailyVol;
    const buf = [];

    for (let t = 0; t < 120; t++) {
      const mult = (t >= 34 && t <= 44) ? 1.95 : (t >= 86 && t <= 95) ? 1.65 : 0.88;
      const r = randNorm(rng) * dailyVol * mult + dailyMean * 0.55;
      buf.push(r);
      runVar = lambdaNum * runVar + (1 - lambdaNum) * r * r;
      const sl = buf.slice(Math.max(0, buf.length - 25));
      const m = sl.reduce((a, b) => a + b, 0) / sl.length;
      const v = sl.reduce((a, b) => a + (b - m) * (b - m), 0) / Math.max(1, sl.length - 1);
      volHistSeries.push(Math.sqrt(Math.max(dailyVol * dailyVol * 0.45, v)) * Math.sqrt(252) * 100);
      volEwmaSeries.push(Math.sqrt(runVar) * Math.sqrt(252) * 100);
      cum *= 1 + r;
      if (cum > peak) peak = cum;
      const dd = ((cum - peak) / peak) * 100;
      if (dd < maxDd) maxDd = dd;
      ddSeries.push(dd);
    }
    const maxDrawdownPct = Math.min(-4.2, maxDd * 1.15);

    // FRTB 99% VaR & 97.5% Expected Shortfall across 3 engines
    const sig = dailyEwma * 0.55 + dailyVol * 0.45;
    const pVar99 = Math.max(0.002, (2.3263 * sig - dailyMean * 0.4) * sqrtH);
    const pEs975 = Math.max(0.0022, (2.3378 * sig - dailyMean * 0.4) * sqrtH);
    const pVar95 = Math.max(0.0015, (1.6449 * sig - dailyMean * 0.4) * sqrtH);
    const pEs99 = Math.max(0.0025, (2.6652 * sig - dailyMean * 0.4) * sqrtH);

    const tfHist = 1 + Math.max(0, -portSkew) * 0.22 + Math.max(0, portKurt) * 0.045;
    const tfMc = 1 + Math.max(0, -portSkew) * 0.27 + Math.max(0, portKurt) * 0.078;
    const notional = Math.max(1000, Number(state.notional) || 10000000);

    const varModels = {
      hist: {
        var95Pct: pVar95 * (1 + Math.max(0, -portSkew) * 0.09) * 100,
        var99Pct: pVar99 * tfHist * 100,
        es975Pct: pEs975 * tfHist * 1.07 * 100,
        es99Pct: pEs99 * tfHist * 1.11 * 100,
        var99Amt: pVar99 * tfHist * notional,
        es975Amt: pEs975 * tfHist * 1.07 * notional
      },
      param: {
        var95Pct: pVar95 * 100,
        var99Pct: pVar99 * 100,
        es975Pct: pEs975 * 100,
        es99Pct: pEs99 * 100,
        var99Amt: pVar99 * notional,
        es975Amt: pEs975 * notional
      },
      mc: {
        var95Pct: pVar95 * (1 + Math.max(0, -portSkew) * 0.11) * 100,
        var99Pct: pVar99 * tfMc * 100,
        es975Pct: pEs975 * tfMc * 1.13 * 100,
        es99Pct: pEs99 * tfMc * 1.18 * 100,
        var99Amt: pVar99 * tfMc * notional,
        es975Amt: pEs975 * tfMc * 1.13 * notional
      }
    };

    // Euler Component VaR Attribution
    const sigmaW = Array(N).fill(0);
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) sigmaW[i] += covEwma[i][j] * assets[j].w;
    }

    const mcVar99Pct = varModels.mc.var99Pct;
    const attribution = assets.map((a, i) => {
      const share = (a.w * sigmaW[i]) / Math.max(1e-10, portEwmaVar);
      const compVarPct = mcVar99Pct * share;
      const marginalVarPct = (mcVar99Pct * sigmaW[i]) / Math.max(1e-10, portEwmaVar);

      let varWithout = 0;
      if (N > 1 && a.w < 0.999) {
        const sc = 1 / (1 - a.w);
        for (let r = 0; r < N; r++) {
          if (r === i) continue;
          for (let c = 0; c < N; c++) {
            if (c === i) continue;
            varWithout += assets[r].w * sc * (assets[c].w * sc) * covEwma[r][c];
          }
        }
      }
      const ratioWo = N > 1 ? Math.sqrt(Math.max(0, varWithout) / Math.max(1e-10, portEwmaVar)) : 0;
      const incVarPct = Math.max(0, mcVar99Pct * (1 - ratioWo * (1 - a.w)));

      return {
        ticker: a.ticker,
        name: a.name,
        market: a.market,
        color: a.color,
        weightPct: a.w * 100,
        riskSharePct: share * 100,
        compVarPct,
        compVarAmt: (compVarPct / 100) * notional,
        marginalVarPct,
        incVarPct,
        concRatio: (share * 100) / Math.max(0.1, a.w * 100)
      };
    });

    const topContributor = attribution.slice().sort((a, b) => b.riskSharePct - a.riskSharePct)[0];

    // 250D Backtest
    const btRng = createRng(hashString("BT|" + seedKey));
    const btRets = [], envMc = [], envHist = [], envParam = [];
    let dSig = dailyVol;
    for (let d = 0; d < 250; d++) {
      const cluster = (d >= 58 && d <= 63) || (d >= 173 && d <= 177);
      const kick = cluster ? 1.88 : d === 115 ? 2.15 : 0.94;
      const r = (randNorm(btRng) / Math.sqrt(0.72 + 0.58 * btRng())) * dailyVol * kick * 0.86 + dailyMean * 0.3;
      btRets.push(r);
      const prev = dSig;
      dSig = Math.sqrt(0.92 * prev * prev + 0.08 * r * r);
      envParam.push(dailyVol * 2.24);
      envHist.push((dailyVol * 0.72 + prev * 0.28) * 2.46);
      envMc.push((dailyVol * 0.32 + prev * 0.68) * 2.66);
    }

    const backtest = {
      returnsPct: btRets.map((v) => v * 100),
      envelopesPct: {
        mc: envMc.map((v) => v * 100),
        hist: envHist.map((v) => v * 100),
        param: envParam.map((v) => v * 100)
      },
      stats: {
        mc: evalBacktest(btRets, envMc),
        hist: evalBacktest(btRets, envHist),
        param: evalBacktest(btRets, envParam)
      }
    };

    // Stress Scenarios
    const cs = state.customStress || { eqGlobal: -18, eqBist: -22, ratesBps: 200, fxPct: 15, corrStress: 0.85 };
    function runStress(key) {
      let totalPct = 0;
      const rows = assets.map((a) => {
        let sh = 0;
        if (key === "gfc2008") sh = a.crises.gfc2008;
        else if (key === "covid2020") sh = a.crises.covid2020;
        else if (key === "rates2022") sh = a.crises.rates2022;
        else {
          const g = (cs.eqGlobal / 100) * a.factors[0];
          const b = (cs.eqBist / 100) * a.factors[1];
          const dur = (cs.ratesBps / 100) * 0.065 * a.factors[3];
          const fx = state.currency === "TRY" ? (cs.fxPct / 100) * a.factors[5] : -(cs.fxPct / 100) * (a.market.includes("TRY") ? 0.45 : 0);
          sh = Math.max(-0.85, Math.min(0.85, g * 0.58 + b * 0.62 + dur + fx));
        }
        const contribPct = a.w * sh * 100;
        totalPct += contribPct;
        return {
          ticker: a.ticker,
          color: a.color,
          weightPct: a.w * 100,
          shockPct: sh * 100,
          contribPct,
          contribAmt: (contribPct / 100) * notional
        };
      });
      const cm = key === "gfc2008" ? 1.48 : key === "covid2020" ? 1.42 : key === "rates2022" ? 1.28 : 1 + cs.corrStress * 0.42;
      return {
        totalPct,
        totalAmt: (totalPct / 100) * notional,
        stressedEsPct: varModels.mc.es975Pct * cm,
        rows: rows.sort((x, y) => x.contribPct - y.contribPct)
      };
    }

    const stress = {
      gfc2008: runStress("gfc2008"),
      covid2020: runStress("covid2020"),
      rates2022: runStress("rates2022"),
      custom: runStress("custom")
    };

    const apiSchema = {
      endpoint: "POST https://api.thetapane.com/v1/portfolio/risk-suite",
      note: "Illustrative client-side preview payload ready for FastAPI quant engine binding",
      request: {
        base_currency: state.currency,
        notional_value: notional,
        lookback_days: windowDays,
        horizon_days: horizonDays,
        ewma_lambda: lambdaNum,
        benchmark: state.benchmark,
        frtb_confidence: { var: 0.99, es: 0.975 },
        positions: assets.map((a) => ({ ticker: a.ticker, weight: Number(a.w.toFixed(4)) })),
        custom_stress: cs
      }
    };

    return {
      rawSum,
      notional,
      assets,
      corr,
      histVolPct: histVol * 100,
      ewmaVolPct: ewmaVol * 100,
      regimeRatio: ewmaVol / histVol,
      maxDrawdownPct,
      portBeta,
      sharpe,
      sortino,
      skewness: portSkew,
      kurtosis: portKurt,
      divBenefitPct,
      volHistSeries,
      volEwmaSeries,
      ddSeries,
      varModels,
      attribution,
      topContributor,
      backtest,
      stress,
      apiSchema
    };
  }

  window.ThetaQuantPreview = { PRESETS, compute };
})();
