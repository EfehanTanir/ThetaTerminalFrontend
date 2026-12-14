/**
 * ThetaPane Terminal (`terminal test`) — Interactive UI, Frameless Vector Plots & Bilingual Sync
 * Adheres strictly to PRISM + Refinement Pass rules:
 * - Syncs WebGL Glass Prism canvas directly from the semantic <h1> DOM text on TR/EN toggle.
 * - Zero external dependencies, zero nested box clutter, prefers-reduced-motion compliant.
 */
(function () {
  "use strict";

  const I18N = {
    tr: {
      "nav.portfolio": "Portföy",
      "nav.vol": "Volatilite & Korelasyon",
      "nav.var": "VaR & FRTB ES",
      "nav.bt": "Backtesting",
      "nav.rc": "Risk Katkısı",
      "nav.stress": "Stres Testi",
      "nav.meth": "Metodoloji",
      "top.previewBtn": "Önizleme Modu · API Şeması",

      "hero.h1": "Portföy riskini net gör.",
      "hero.sub": "Tekil hisse gürültüsü yerine çoklu-varlık kovaryans vektörü (w'Σw) üzerinden FRTB kuyruk riski, model doğrulama ve stres analizi.",

      "p.notional": "SERMAYE",
      "p.window": "PENCERE",
      "p.horizon": "UFUK",

      "desk.builderTitle": "Portföy Girişi (Ticker + Ağırlık)",
      "desk.builderSub": "Aşağıdaki tüm bölümler bu portföy dağılımına göre anlık yeniden hesaplanır.",
      "pre.1": "BIST & Küresel",
      "pre.2": "BIST 30 Çekirdek",
      "pre.3": "ABD Teknoloji",
      "pre.4": "Defansif Sepet",
      "desk.norm": "%100'e Tamamla",
      "desk.eq": "Eşit Dağıt (1/N)",
      "desk.ledgerTitle": "Aktif Portföy Vektörü",

      "s1.h2": "Volatilite sabit kalmaz; kümelenir.",
      "s1.lead": "Eşit ağırlıklı tarihsel volatilite ile yakın şoklara duyarlı EWMA rejimini, zirve-dip çekilmeyi (Max Drawdown) ve varlıklar arası korelasyon matrisini birlikte izleyin.",
      "s1.k1": "TARİHSEL VOL (YILLIK)",
      "s1.k2": "EWMA VOLATİLİTE",
      "s1.k4": "PORTFÖY BETA (β)",
      "s1.k5sub": "Yıllık Riske Göre Verim",
      "s1.k6": "ÇEŞİTLENDİRME KALKANI",
      "s1.c1Title": "Tarihsel vs. EWMA Volatilite Zaman Serisi",
      "s1.c1Sub": "Şok sonrası EWMA'nın hızla yükselip üstel sönümlenmesi, sabit pencereli tarihsel volatilitenin gecikmesini açığa çıkarır.",
      "s1.c2Title": "Underwater Max Drawdown Eğrisi",
      "s1.c2Sub": "Portföy birikimli zirvesinden (High-Water Mark) gerçekleşen yüzde düşüş derinliği.",
      "s1.corrTitle": "Varlıklar Arası Korelasyon Matrisi",
      "s1.corrSub": "Portföydeki aktif varlıkların ikili doğrusal korelasyonları (USD-düzeltilmiş bazda).",

      "s2.h2": "Üç motor yan yana: %99 VaR ve %97,5 FRTB ES.",
      "s2.lead": "Basel III / FRTB standardı, kuyruk körlüğünü gidermek için %99 VaR yerine eşiği aşan kayıpların beklenen ortalaması olan %97,5 Expected Shortfall'u esas alır.",
      "s2.m1": "TARİHSEL SİMÜLASYON",
      "s2.m1d": "Dağılım ailesi varsaymadan gerçekleşmiş portföy getirilerinin doğrudan ampirik sol kuyruk kantillerini alır.",
      "s2.m2": "PARAMETRİK (VARYANS-KOVARYANS)",
      "s2.m2d": "Normal dağılım altında %99 VaR (2.33σ) ile %97,5 ES (2.34σ) neredeyse çakışır; kalın kuyruk riskini eksik fiyatlar.",
      "s2.m3": "MONTE CARLO (10.000 YOL · STUDENT-t)",
      "s2.m3d": "Cholesky ayrıştırmalı kalın kuyruklu (ν=5) simülasyon; uç şoklarda %97,5 ES'nin neden Normal modelden ayrıştığını yakalar.",
      "s2.plotTitle": "Sol Kuyruk Yoğunluğu: Normal Eğri vs. Kalın Kuyruk FRTB ES",
      "s2.tblTitle": "Kantil Karşılaştırma Cetveli",
      "s2.tblSub": "Aktif ufuk ve portföy büyüklüğü üzerinden yan yana kayıp tahminleri.",

      "s3.h2": "VaR'ı hesaplamak kolaydır; doğrulamak masayı ayırır.",
      "s3.lead": "250 iş günü boyunca gerçekleşen portföy P&L serisini modelin %99 VaR zarfıyla sınayın: aşım sayısını Kupiec POF, ardışık gün kümelenmesini Christoffersen testi denetler.",
      "s3.plotTitle": "250 Günlük Gerçekleşen Portföy P&L vs. Dinamik %99 VaR Sınırı",

      "s4.barsTitle": "Sermaye Ağırlığı (%w) vs. Riske Katkı (%cVaR)",
      "s4.barsSub": "Euler ayrıştırmasına göre pozisyonların Component VaR toplamı birebir toplam portföy VaR'ına eşittir.",

      "s5.h2": "Tarihsel krizler ve kendi stres senaryonuz.",
      "s5.lead": "Normal piyasa korelasyonlarının çöktüğü 2008 Lehman, Mart 2020 COVID-19 ve 2022 faiz şoklarını veya kendi makro faktör şokunuzu portföye uygulayın.",
      "s5.c1": "2008 Küresel Finans Krizi",
      "s5.c2": "Mart 2020 COVID-19 Şoku",
      "s5.c3": "2022 Küresel Faiz Şoku",
      "s5.c4": "Kullanıcının Senaryosu",
      "s5.customTitle": "Özel Makro & Faktör Şok Tasarımcısı",
      "s5.reset": "Sıfırla",
      "s5.customSub": "Kaydırıcılar hareket ettiğinde her pozisyon kendi hisse betası, faiz dürasyonu ve kur çarpanıyla yeniden fiyatlanır.",
      "s5.sl1": "Küresel / ABD Hisse Şoku (SPX · NASDAQ)",
      "s5.sl2": "BIST Endeks Şoku (XU100)",
      "s5.sl3": "Faiz Eğrisi Şoku (bps)",
      "s5.sl4": "Kur Şoku (USD/TRY & Sepet)",
      "s5.sl5": "Korelasyon Sıkışması (ρ → 1 Yakınsaması)",

      "s6.h2": "Metodoloji, varsayımlar ve modelin patladığı yerler.",
      "s6.lead": "Hiçbir risk modeli kusursuz değildir. Formülleri, temel istatistiksel kabulleri ve gerçek piyasa krizlerinde modellerin nerede kırıldığını şeffafça tanımlıyoruz.",

      "foot.note": "İstemci-içi önizleme arayüzü — hesaplama motoru bağlantısı için FastAPI şeması hazırdır.",
      "foot.disclaimer": "ÖRNEK ÖNİZLEME VERİSİ · YATIRIM TAVSİYESİ DEĞİLDİR"
    },
    en: {
      "nav.portfolio": "Portfolio",
      "nav.vol": "Volatility & Correlation",
      "nav.var": "VaR & FRTB ES",
      "nav.bt": "Backtesting",
      "nav.rc": "Risk Attribution",
      "nav.stress": "Stress Testing",
      "nav.meth": "Methodology",
      "top.previewBtn": "Preview Mode · API Schema",

      "hero.h1": "Portfolio risk, refracted.",
      "hero.sub": "Move beyond isolated single-stock noise: FRTB tail risk, regulatory backtesting, and macro stress across the joint covariance vector (w'Σw).",

      "p.notional": "CAPITAL",
      "p.window": "WINDOW",
      "p.horizon": "HORIZON",

      "desk.builderTitle": "Portfolio Input (Ticker + Weight)",
      "desk.builderSub": "Every analytical chapter below recomputes instantaneously across this portfolio vector.",
      "pre.1": "BIST & Global",
      "pre.2": "BIST 30 Core",
      "pre.3": "US Tech & Bond",
      "pre.4": "Defensive Multi",
      "desk.norm": "Normalize 100%",
      "desk.eq": "Equalize (1/N)",
      "desk.ledgerTitle": "Active Portfolio Vector",

      "s1.h2": "Volatility is never static; it clusters.",
      "s1.lead": "Track equal-weighted historical volatility alongside shock-responsive EWMA regimes, peak-to-trough Max Drawdown, and cross-asset correlations.",
      "s1.k1": "HISTORICAL VOL (ANN.)",
      "s1.k2": "EWMA VOLATILITY",
      "s1.k4": "PORTFOLIO BETA (β)",
      "s1.k5sub": "Risk-Adjusted Efficiency",
      "s1.k6": "DIVERSIFICATION SHIELD",
      "s1.c1Title": "Historical vs. EWMA Volatility Time Series",
      "s1.c1Sub": "Post-shock EWMA spikes and exponential decay expose the lag of fixed-window rolling volatility.",
      "s1.c2Title": "Underwater Max Drawdown Curve",
      "s1.c2Sub": "Percentage drawdown depth below cumulative portfolio High-Water Mark.",
      "s1.corrTitle": "Cross-Asset Correlation Matrix",
      "s1.corrSub": "Pairwise linear correlations across active portfolio holdings (USD-adjusted basis).",

      "s2.h2": "Three engines side by side: 99% VaR & 97.5% FRTB ES.",
      "s2.lead": "Basel III / FRTB replaces 99% VaR cutoff blindness with 97.5% Expected Shortfall — the conditional average loss across the extreme left tail.",
      "s2.m1": "HISTORICAL SIMULATION",
      "s2.m1d": "Extracts direct empirical left-tail quantiles from realized portfolio paths without parametric assumptions.",
      "s2.m2": "PARAMETRIC (VARIANCE-COVARIANCE)",
      "s2.m2d": "Under Gaussian normality, 99% VaR (2.33σ) and 97.5% ES (2.34σ) nearly coincide, underpricing fat tails.",
      "s2.m3": "MONTE CARLO (10,000 PATHS · STUDENT-t)",
      "s2.m3d": "Cholesky-decomposed fat-tailed (ν=5) simulation exposing why 97.5% ES diverges sharply from Normal VaR.",
      "s2.plotTitle": "Left-Tail Density: Gaussian Curve vs. Fat-Tailed FRTB ES",
      "s2.tblTitle": "Quantile Comparison Ledger",
      "s2.tblSub": "Side-by-side percentage and monetary loss estimates for the active horizon.",

      "s3.h2": "Computing VaR is easy; validating it separates the desk.",
      "s3.lead": "Audit 250 trading days of realized portfolio P&L against dynamic 99% VaR: Kupiec POF tests breach frequency while Christoffersen tests clustering.",
      "s3.plotTitle": "250-Day Realized Portfolio P&L vs. Dynamic 99% VaR Boundary",

      "s4.barsTitle": "Capital Weight (%w) vs. Risk Contribution (%cVaR)",
      "s4.barsSub": "By Euler's homogeneous theorem, position Component VaRs sum exactly to total diversified portfolio VaR.",

      "s5.h2": "Historical crisis regimes and your own scenario.",
      "s5.lead": "Subject your portfolio to 2008 Lehman, March 2020 COVID-19, the 2022 Rate Shock, or custom macro factor shocks.",
      "s5.c1": "2008 Global Financial Crisis",
      "s5.c2": "March 2020 COVID-19 Shock",
      "s5.c3": "2022 Global Rate Shock",
      "s5.c4": "Custom User Scenario",
      "s5.customTitle": "Custom Macro & Factor Shock Designer",
      "s5.reset": "Reset",
      "s5.customSub": "Moving sliders reprices every holding instantaneously via equity beta, rate duration, and FX sensitivity.",
      "s5.sl1": "Global / US Equity Shock (SPX · NASDAQ)",
      "s5.sl2": "BIST Equity Index Shock (XU100)",
      "s5.sl3": "Yield Curve Shock (bps)",
      "s5.sl4": "FX Shock (USD/TRY & EM Basket)",
      "s5.sl5": "Correlation Compression (ρ → 1 Convergence)",

      "s6.h2": "Methodology, assumptions, and where the model breaks.",
      "s6.lead": "No risk model is infallible. Here are the exact equations, statistical assumptions, and real-world crisis failure modes.",

      "foot.note": "Client-side preview interface — FastAPI request schema ready for quant engine binding.",
      "foot.disclaimer": "ILLUSTRATIVE PREVIEW DATASET · NOT INVESTMENT ADVICE"
    }
  };

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  document.addEventListener("DOMContentLoaded", () => {
    const prism = window.ThetaPrismStage ? window.ThetaPrismStage.init() : null;
    const Preview = window.ThetaQuantPreview;

    const state = {
      lang: "tr",
      notional: 10000000,
      currency: "TRY",
      lookback: 252,
      horizon: 1,
      lambda: 0.94,
      benchmark: "XU100",
      btModel: "mc",
      scenario: "gfc2008",
      positions: Preview.PRESETS.bistGlobal.map((p) => ({ ticker: p.ticker, weight: p.weight })),
      customStress: { eqGlobal: -18, eqBist: -22, ratesBps: 200, fxPct: 15, corrStress: 0.85 }
    };

    let snap = null;

    function symCcy() {
      return state.currency === "USD" ? "$" : state.currency === "EUR" ? "€" : "₺";
    }

    function fmtMoney(v, compact) {
      const s = v < 0 ? "-" : "";
      const a = Math.abs(v);
      if (compact && a >= 1e6) return `${s}${symCcy()}${(a / 1e6).toFixed(2)}M`;
      return `${s}${symCcy()}${Math.round(a).toLocaleString("en-US")}`;
    }

    /* ------------------------------------------------------------------
       1. THEME & BILINGUAL SWITCHING (Syncs WebGL Prism Canvas)
       ------------------------------------------------------------------ */
    document.getElementById("btn-theme").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("qp-prism-theme", next);
      } catch (_) {}
      if (prism) prism.refreshTheme();
    });

    function applyI18n() {
      const d = I18N[state.lang];
      document.documentElement.lang = state.lang;
      document.querySelectorAll("[data-i18n]").forEach((el) => {
        const k = el.getAttribute("data-i18n");
        if (d[k] !== undefined) el.textContent = d[k];
      });
      document.querySelectorAll("[data-lang]").forEach((b) => {
        b.classList.toggle("is-active", b.getAttribute("data-lang") === state.lang);
      });
      // Re-rasterize semantic <h1> text into WebGL Prism texture!
      if (prism) prism.refreshHeadline();
      renderMethodologySwiss();
    }

    document.querySelectorAll("[data-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const l = btn.getAttribute("data-lang");
        if (l && l !== state.lang) {
          state.lang = l;
          applyI18n();
          updateAll(true);
        }
      });
    });

    /* ------------------------------------------------------------------
       2. FRAMELESS VECTOR SVG CHARTS
       ------------------------------------------------------------------ */
    function drawVolPlot(hist, ewma) {
      const W = 580, H = 180, pL = 40, pR = 12, pT = 14, pB = 22;
      const pW = W - pL - pR, pH = H - pT - pB;
      const all = hist.concat(ewma);
      const minV = Math.max(0, Math.min.apply(null, all) * 0.88);
      const maxV = Math.max.apply(null, all) * 1.1;
      const sp = Math.max(1, maxV - minV);
      const x = (i) => pL + (i / (hist.length - 1)) * pW;
      const y = (v) => pT + pH - ((v - minV) / sp) * pH;

      const dH = hist.map((v, i) => `${i ? "L" : "M"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
      const dE = ewma.map((v, i) => `${i ? "L" : "M"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
      const ticks = [minV, (minV + maxV) / 2, maxV];

      document.getElementById("plot-volatility").innerHTML = `
        <div class="pt-chart-key">
          <span class="pt-key-line"><i style="background:var(--blue);"></i>EWMA (λ=${state.lambda})</span>
          <span class="pt-key-line"><i style="background:var(--fg-soft);"></i>${state.lang === "tr" ? "Tarihsel Volatilite" : "Historical Vol"}</span>
        </div>
        <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Historical vs EWMA Volatility">
          ${ticks.map((t) => `<line x1="${pL}" y1="${y(t).toFixed(1)}" x2="${W - pR}" y2="${y(t).toFixed(1)}" stroke="var(--svg-grid)" /><text x="${pL - 5}" y="${(y(t) + 3).toFixed(1)}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">${t.toFixed(1)}%</text>`).join("")}
          <line x1="${pL}" y1="${pT + pH}" x2="${W - pR}" y2="${pT + pH}" stroke="var(--svg-axis)" />
          <path d="${dH}" fill="none" stroke="var(--fg-soft)" stroke-width="1.4" stroke-dasharray="4 3" />
          <path d="${dE}" fill="none" stroke="var(--blue)" stroke-width="2" />
        </svg>
      `;
    }

    function drawDdPlot(dd, maxDd) {
      const W = 580, H = 155, pL = 40, pR = 12, pT = 12, pB = 22;
      const pW = W - pL - pR, pH = H - pT - pB;
      const minD = Math.min(maxDd, Math.min.apply(null, dd)) * 1.12;
      const x = (i) => pL + (i / (dd.length - 1)) * pW;
      const y = (v) => pT + (Math.abs(v) / Math.max(1, Math.abs(minD))) * pH;

      const line = dd.map((v, i) => `${i ? "L" : "M"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
      const area = `M ${pL} ${pT} ${dd.map((v, i) => `L ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ")} L ${x(dd.length - 1).toFixed(1)} ${pT} Z`;

      document.getElementById("plot-drawdown").innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Max Drawdown Curve">
          <line x1="${pL}" y1="${pT}" x2="${W - pR}" y2="${pT}" stroke="var(--svg-axis)" />
          <line x1="${pL}" y1="${y(minD * 0.5).toFixed(1)}" x2="${W - pR}" y2="${y(minD * 0.5).toFixed(1)}" stroke="var(--svg-grid)" />
          <text x="${pL - 5}" y="${pT + 3}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">0%</text>
          <text x="${pL - 5}" y="${(y(minD * 0.5) + 3).toFixed(1)}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">${(minD * 0.5).toFixed(1)}%</text>
          <path d="${area}" fill="var(--down-tint)" />
          <path d="${line}" fill="none" stroke="var(--down)" stroke-width="1.7" />
        </svg>
      `;
    }

    function drawTailDensity(s) {
      const W = 580, H = 205, pL = 24, pR = 18, pT = 20, pB = 26;
      const pW = W - pL - pR, pH = H - pT - pB;
      const mc = s.varModels.mc;
      const sigma = Math.max(0.4, s.varModels.param.var99Pct / 2.3263);
      const xMin = -sigma * 4.2, xMax = sigma * 3.5;
      const px = (v) => pL + ((v - xMin) / (xMax - xMin)) * pW;

      const N = 120;
      const norm = [], fat = [];
      let peak = 0;
      for (let i = 0; i <= N; i++) {
        const xv = xMin + (i / N) * (xMax - xMin);
        const z = xv / sigma;
        const g = Math.exp(-0.5 * z * z);
        const sk = z < 0 ? z * 0.85 : z * 1.07;
        const f = Math.pow(1 + (sk * sk) / 4.5, -2.75) * 1.04;
        peak = Math.max(peak, g, f);
        norm.push({ x: xv, y: g });
        fat.push({ x: xv, y: f });
      }
      const py = (d) => pT + pH - (d / peak) * (pH - 6);
      const dNorm = norm.map((p, i) => `${i ? "L" : "M"} ${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(" ");
      const dFat = fat.map((p, i) => `${i ? "L" : "M"} ${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(" ");

      const varX = Math.max(pL + 22, Math.min(W - pR - 40, px(-mc.var99Pct)));
      const esX = Math.max(pL + 10, Math.min(varX - 10, px(-mc.es975Pct)));
      const tailPts = fat.filter((p) => p.x <= -mc.var99Pct);
      const tailArea =
        tailPts.length > 1
          ? `M ${px(tailPts[0].x).toFixed(1)} ${pT + pH} ${tailPts.map((p) => `L ${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(" ")} L ${varX.toFixed(1)} ${pT + pH} Z`
          : "";

      document.getElementById("plot-var-tail").innerHTML = `
        <div class="pt-chart-key">
          <span class="pt-key-line"><i style="background:var(--fg);"></i>Student-t (Monte Carlo)</span>
          <span class="pt-key-line"><i style="background:var(--fg-soft);"></i>Normal (Parametrik)</span>
          <span class="pt-key-line"><i style="background:var(--down);"></i>99% VaR &amp; 97.5% ES</span>
        </div>
        <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Tail Risk Distribution">
          <line x1="${pL}" y1="${pT + pH}" x2="${W - pR}" y2="${pT + pH}" stroke="var(--svg-axis)" />
          ${tailArea ? `<path d="${tailArea}" fill="var(--down-tint)" />` : ""}
          <path d="${dNorm}" fill="none" stroke="var(--fg-soft)" stroke-width="1.4" stroke-dasharray="4 3" />
          <path d="${dFat}" fill="none" stroke="var(--fg)" stroke-width="2" />
          <line x1="${varX.toFixed(1)}" y1="${pT + 4}" x2="${varX.toFixed(1)}" y2="${pT + pH}" stroke="var(--down)" stroke-width="1.5" stroke-dasharray="3 3" />
          <text x="${(varX + 5).toFixed(1)}" y="${pT + 14}" font-family="var(--font-mono)" font-size="9.5" font-weight="600" fill="var(--down)">99% VaR (-${mc.var99Pct.toFixed(2)}%)</text>
          <line x1="${esX.toFixed(1)}" y1="${pT + 28}" x2="${esX.toFixed(1)}" y2="${pT + pH}" stroke="var(--accent)" stroke-width="1.6" />
          <text x="${esX.toFixed(1)}" y="${pT + 24}" font-family="var(--font-mono)" font-size="9.5" font-weight="600" fill="var(--accent)">97.5% ES (-${mc.es975Pct.toFixed(2)}%)</text>
        </svg>
      `;
    }

    function drawBacktestPlot(rets, env, hits) {
      const W = 920, H = 200, pL = 42, pR = 14, pT = 14, pB = 24;
      const pW = W - pL - pR, pH = H - pT - pB;
      const maxA = Math.max(Math.max.apply(null, rets.map(Math.abs)), Math.max.apply(null, env)) * 1.12;
      const x = (i) => pL + (i / (rets.length - 1)) * pW;
      const y0 = pT + pH * 0.46;
      const sc = (pH * 0.5) / Math.max(0.5, maxA);
      const y = (v) => y0 - v * sc;

      const stems = rets
        .map((r, i) => {
          const b = hits[i] === 1;
          return `<line x1="${x(i).toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x(i).toFixed(1)}" y2="${y(r).toFixed(1)}" stroke="${b ? "var(--down)" : "var(--border-strong)"}" stroke-width="${b ? "2.2" : "1.2"}" />`;
        })
        .join("");

      const envPath = env.map((v, i) => `${i ? "L" : "M"} ${x(i).toFixed(1)} ${y(-v).toFixed(1)}`).join(" ");
      const dots = rets
        .map((r, i) => (hits[i] ? `<circle cx="${x(i).toFixed(1)}" cy="${y(r).toFixed(1)}" r="3.4" fill="var(--down)" />` : ""))
        .join("");

      document.getElementById("plot-backtest").innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="250-Day VaR Backtest">
          <line x1="${pL}" y1="${y0.toFixed(1)}" x2="${W - pR}" y2="${y0.toFixed(1)}" stroke="var(--svg-axis)" />
          <text x="${pL - 6}" y="${(y0 + 3).toFixed(1)}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">0.0%</text>
          <text x="${pL - 6}" y="${(y(-maxA * 0.65) + 3).toFixed(1)}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">-${(maxA * 0.65).toFixed(1)}%</text>
          ${stems}
          <path d="${envPath}" fill="none" stroke="var(--blue)" stroke-width="1.8" />
          ${dots}
          <text x="${pL}" y="${H - 6}" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">T-250G</text>
          <text x="${W - pR}" y="${H - 6}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">T-0</text>
        </svg>
      `;
    }

    /* ------------------------------------------------------------------
       3. SECTION RENDERERS
       ------------------------------------------------------------------ */
    function renderDesk(s) {
      const tr = state.lang === "tr";
      document.getElementById("desk-summary-line").textContent = tr
        ? `${s.assets.length} POZİSYON · BİRLEŞİK PORTFÖY VEKTÖRÜ (w'Σw)`
        : `${s.assets.length} HOLDINGS · JOINT PORTFOLIO VECTOR (w'Σw)`;

      const ok = Math.abs(s.rawSum - 100) < 0.15;
      const stEl = document.getElementById("weight-total-status");
      stEl.textContent = ok
        ? `${tr ? "TOPLAM" : "SUM"}: %${s.rawSum.toFixed(1)}`
        : `${tr ? "TOPLAM" : "SUM"}: %${s.rawSum.toFixed(1)} (${tr ? "Otomatik %100 Ölçekli" : "Auto-Scaled to 100%"})`;
      stEl.className = `mono ${ok ? "t-up" : "t-warn"}`;

      document.getElementById("alloc-visual-strip").innerHTML = s.assets
        .map((a) => `<div style="width:${(a.w * 100).toFixed(2)}%;background:${a.color};height:100%;"></div>`)
        .join("");

      document.getElementById("holdings-thead").innerHTML = tr
        ? `<th>TICKER</th><th>PİYASA</th><th class="num">GİRİLEN AĞIRLIK</th><th class="num">EFEKTİF</th><th class="num">RİSK PAYI (cVaR)</th><th></th>`
        : `<th>TICKER</th><th>MARKET</th><th class="num">INPUT WEIGHT</th><th class="num">EFFECTIVE</th><th class="num">RISK SHARE</th><th></th>`;

      const tbody = document.getElementById("holdings-tbody");
      tbody.innerHTML = s.assets
        .map((a, i) => {
          const rc = s.attribution[i];
          return `
            <tr>
              <td class="mono"><span style="display:inline-block;width:7px;height:7px;background:${a.color};margin-right:6px;"></span><strong>${esc(a.ticker)}</strong></td>
              <td class="mono" style="font-size:11px;color:var(--fg-soft);">${esc(a.market)}</td>
              <td class="num">
                <input type="range" class="pt-w-slider" data-sl="${i}" min="0" max="100" step="0.5" value="${Math.min(100, a.rawWeight)}" />
                <input type="number" class="pt-w-input" data-wi="${i}" min="0" max="100" step="0.5" value="${a.rawWeight}" />%
              </td>
              <td class="num">${(a.w * 100).toFixed(1)}%</td>
              <td class="num ${rc.riskSharePct > a.w * 100 * 1.15 ? "t-down" : ""}" style="font-weight:600;">${rc.riskSharePct.toFixed(1)}%</td>
              <td class="num">${s.assets.length > 1 ? `<button type="button" class="pt-del-btn" data-rm="${i}" title="Sil">×</button>` : ""}</td>
            </tr>
          `;
        })
        .join("");

      tbody.querySelectorAll("[data-wi]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const idx = Number(inp.getAttribute("data-wi"));
          state.positions[idx].weight = Math.max(0, Number(inp.value) || 0);
          clearPresetActive();
          updateAll(true);
        });
      });

      tbody.querySelectorAll("[data-sl]").forEach((sl) => {
        sl.addEventListener("input", () => {
          const idx = Number(sl.getAttribute("data-sl"));
          state.positions[idx].weight = Number(sl.value);
          const num = tbody.querySelector(`[data-wi="${idx}"]`);
          if (num) num.value = sl.value;
          clearPresetActive();
          updateAll(false);
        });
        sl.addEventListener("change", () => updateAll(true));
      });

      tbody.querySelectorAll("[data-rm]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (state.positions.length > 1) {
            state.positions.splice(Number(btn.getAttribute("data-rm")), 1);
            clearPresetActive();
            updateAll(true);
          }
        });
      });
    }

    function renderChapter1(s) {
      const tr = state.lang === "tr";
      document.getElementById("k-hist-vol").textContent = `${s.histVolPct.toFixed(2)}%`;
      document.getElementById("k-hist-daily").textContent = `${tr ? "Günlük σ" : "Daily σ"}: ${(s.histVolPct / Math.sqrt(252)).toFixed(2)}%`;
      document.getElementById("k-ewma-vol").textContent = `${s.ewmaVolPct.toFixed(2)}%`;
      document.getElementById("k-ewma-ratio").textContent = `λ=${state.lambda} · ${s.regimeRatio.toFixed(2)}x`;
      document.getElementById("k-mdd").textContent = `${s.maxDrawdownPct.toFixed(2)}%`;
      document.getElementById("k-mdd-amt").textContent = fmtMoney((s.maxDrawdownPct / 100) * s.notional, true);
      document.getElementById("k-beta").textContent = s.portBeta.toFixed(2);
      document.getElementById("k-beta-bench").textContent = `vs. ${state.benchmark}`;
      document.getElementById("k-sharpe-sortino").textContent = `${s.sharpe.toFixed(2)} / ${s.sortino.toFixed(2)}`;
      document.getElementById("k-div").textContent = `-${s.divBenefitPct.toFixed(1)}%`;
      document.getElementById("k-kurt").textContent = `Skew ${s.skewness.toFixed(2)} · Kurt +${s.kurtosis.toFixed(2)}`;

      drawVolPlot(s.volHistSeries, s.volEwmaSeries);
      drawDdPlot(s.ddSeries, s.maxDrawdownPct);

      const heads = s.assets.map((a) => `<th>${esc(a.ticker)}</th>`).join("");
      const rows = s.assets
        .map((ra, i) => {
          const tds = s.assets
            .map((_, j) => {
              const v = s.corr[i][j];
              const bg =
                i === j
                  ? "var(--bg-subtle)"
                  : v >= 0.55
                  ? "var(--down-tint)"
                  : v < 0
                  ? "var(--up-tint)"
                  : "transparent";
              return `<td style="background:${bg};font-weight:${i === j || Math.abs(v) > 0.5 ? "600" : "400"};">${v.toFixed(2)}</td>`;
            })
            .join("");
          return `<tr><th>${esc(ra.ticker)}</th>${tds}</tr>`;
        })
        .join("");

      document.getElementById("corr-wrap").innerHTML = `
        <table class="pt-corr-table">
          <thead><tr><th>ρ</th>${heads}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    }

    function renderChapter2(s) {
      const tr = state.lang === "tr";
      const { hist, param, mc } = s.varModels;
      document.getElementById("v-hist-99").textContent = `-${hist.var99Pct.toFixed(2)}%`;
      document.getElementById("v-hist-99-amt").textContent = fmtMoney(-hist.var99Amt, false);
      document.getElementById("v-hist-es").textContent = `-${hist.es975Pct.toFixed(2)}%`;
      document.getElementById("v-hist-es-amt").textContent = fmtMoney(-hist.es975Amt, false);

      document.getElementById("v-param-99").textContent = `-${param.var99Pct.toFixed(2)}%`;
      document.getElementById("v-param-99-amt").textContent = fmtMoney(-param.var99Amt, false);
      document.getElementById("v-param-es").textContent = `-${param.es975Pct.toFixed(2)}%`;
      document.getElementById("v-param-es-amt").textContent = fmtMoney(-param.es975Amt, false);

      document.getElementById("v-mc-99").textContent = `-${mc.var99Pct.toFixed(2)}%`;
      document.getElementById("v-mc-99-amt").textContent = fmtMoney(-mc.var99Amt, false);
      document.getElementById("v-mc-es").textContent = `-${mc.es975Pct.toFixed(2)}%`;
      document.getElementById("v-mc-es-amt").textContent = fmtMoney(-mc.es975Amt, false);

      const gap = ((mc.es975Pct / Math.max(0.01, param.es975Pct) - 1) * 100).toFixed(1);
      document.getElementById("s2-tail-gap-text").textContent = tr
        ? `Kalın kuyruklu Monte Carlo %97,5 ES, Normal Parametrik modelden +%${gap} daha fazla uç kayıp fiyatlıyor.`
        : `Fat-tailed Monte Carlo 97.5% ES prices +${gap}% deeper tail severity than Gaussian Parametric.`;

      drawTailDensity(s);

      document.getElementById("var-ledger-head").innerHTML = tr
        ? `<th>SEVİYE (${state.horizon}G)</th><th class="num">TARİHSEL</th><th class="num">PARAMETRİK</th><th class="num">MONTE CARLO</th><th class="num">PARASAL (MC)</th>`
        : `<th>QUANTILE (${state.horizon}D)</th><th class="num">HISTORICAL</th><th class="num">PARAMETRIC</th><th class="num">MONTE CARLO</th><th class="num">MONETARY (MC)</th>`;

      const qRows = [
        ["95% VaR", hist.var95Pct, param.var95Pct, mc.var95Pct],
        ["99% VaR", hist.var99Pct, param.var99Pct, mc.var99Pct],
        ["97.5% ES (FRTB)", hist.es975Pct, param.es975Pct, mc.es975Pct],
        ["99% ES", hist.es99Pct, param.es99Pct, mc.es99Pct]
      ];
      document.getElementById("var-ledger-body").innerHTML = qRows
        .map(
          (r) => `
          <tr>
            <td><strong>${r[0]}</strong></td>
            <td class="num">-${r[1].toFixed(2)}%</td>
            <td class="num">-${r[2].toFixed(2)}%</td>
            <td class="num t-down"><strong>-${r[3].toFixed(2)}%</strong></td>
            <td class="num">${fmtMoney(-(r[3] / 100) * s.notional, false)}</td>
          </tr>
        `
        )
        .join("");
    }

    function renderChapter3(s) {
      const tr = state.lang === "tr";
      const k = state.btModel;
      const st = s.backtest.stats[k];

      document.getElementById("ml-green").classList.toggle("is-on", st.zone === "green");
      document.getElementById("ml-yellow").classList.toggle("is-on", st.zone === "yellow");
      document.getElementById("ml-red").classList.toggle("is-on", st.zone === "red");

      const zTag = document.getElementById("bt-zone-tag");
      zTag.className = `pt-status-tag ${st.zone === "green" ? "pt-status-tag--up" : st.zone === "yellow" ? "pt-status-tag--warn" : "pt-status-tag--down"}`;
      zTag.textContent =
        st.zone === "green"
          ? tr ? "YEŞİL BÖLGE" : "GREEN ZONE"
          : st.zone === "yellow"
          ? tr ? "SARI BÖLGE" : "YELLOW ZONE"
          : tr ? "KIRMIZI BÖLGE" : "RED ZONE";

      document.getElementById("bt-breaches-big").textContent = `${st.breaches} / 250 ${tr ? "Aşım" : "Breaches"} (%${st.obsRatePct.toFixed(2)})`;
      document.getElementById("bt-mult-line").textContent = tr
        ? `Basel Sermaye Çarpanı: k = ${st.multiplier} (+${st.plusFactor} ek ceza)`
        : `Basel Capital Multiplier: k = ${st.multiplier} (+${st.plusFactor} add-on)`;

      const kTag = document.getElementById("bt-kupiec-tag");
      kTag.className = `pt-status-tag ${st.passUc ? "pt-status-tag--up" : "pt-status-tag--down"}`;
      kTag.textContent = st.passUc ? (tr ? "H₀ KABUL" : "PASS") : tr ? "H₀ RED" : "FAIL";
      document.getElementById("bt-kupiec-stat").textContent = `LR_uc = ${st.lrUc.toFixed(3)}`;
      document.getElementById("bt-kupiec-p").textContent = `p = ${st.pValUc.toFixed(3)} (χ²(1) < 3.841)`;
      document.getElementById("bt-kupiec-desc").textContent = st.passUc
        ? tr ? "Aşım sıklığı %99 güven aralığıyla istatistiksel olarak tutarlıdır." : "Exception frequency is consistent with 99% confidence."
        : tr ? "Aşım sayısı beklenen %1 oranını istatistiksel olarak aşıyor." : "Exception rate significantly exceeds the 1% target.";

      const cOk = st.passInd && st.passCc;
      const cTag = document.getElementById("bt-christ-tag");
      cTag.className = `pt-status-tag ${cOk ? "pt-status-tag--up" : "pt-status-tag--down"}`;
      cTag.textContent = cOk ? (tr ? "BAĞIMSIZ" : "INDEPENDENT") : tr ? "KÜMELENME" : "CLUSTERED";
      document.getElementById("bt-christ-stat").textContent = `LR_ind = ${st.lrInd.toFixed(3)} · LR_cc = ${st.lrCc.toFixed(3)}`;
      document.getElementById("m-n00").textContent = st.n00;
      document.getElementById("m-n01").textContent = st.n01;
      document.getElementById("m-n10").textContent = st.n10;
      const n11El = document.getElementById("m-n11");
      n11El.textContent = st.n11;
      n11El.className = st.n11 > 0 ? "t-down" : "t-up";

      drawBacktestPlot(s.backtest.returnsPct, s.backtest.envelopesPct[k], st.hits);

      const names = {
        mc: "Monte Carlo + EWMA",
        hist: tr ? "Tarihsel (250G)" : "Historical (250D)",
        param: tr ? "Parametrik (Sabit Normal)" : "Parametric (Static Normal)"
      };
      document.getElementById("bt-table-head").innerHTML = tr
        ? `<th>MODEL</th><th class="num">AŞIM (250G)</th><th class="num">KUPIEC LR_uc</th><th class="num">CHRIST. LR_ind</th><th class="num">BİRLEŞİK LR_cc</th><th class="num">ARD. AŞIM (n₁₁)</th><th class="num">BASEL SINIFI</th>`
        : `<th>MODEL</th><th class="num">BREACHES</th><th class="num">KUPIEC LR_uc</th><th class="num">CHRIST. LR_ind</th><th class="num">JOINT LR_cc</th><th class="num">CLUSTER (n₁₁)</th><th class="num">BASEL ZONE</th>`;

      document.getElementById("bt-table-body").innerHTML = ["mc", "hist", "param"]
        .map((mk) => {
          const ms = s.backtest.stats[mk];
          return `
            <tr style="${mk === k ? "background:var(--bg-subtle);" : ""}">
              <td><strong>${names[mk]}</strong></td>
              <td class="num">${ms.breaches} (%${ms.obsRatePct.toFixed(1)})</td>
              <td class="num ${ms.passUc ? "t-up" : "t-down"}">${ms.lrUc.toFixed(2)} (p=${ms.pValUc.toFixed(2)})</td>
              <td class="num ${ms.passInd ? "t-up" : "t-down"}">${ms.lrInd.toFixed(2)}</td>
              <td class="num ${ms.passCc ? "t-up" : "t-down"}">${ms.lrCc.toFixed(2)}</td>
              <td class="num ${ms.n11 > 0 ? "t-down" : ""}">${ms.n11}</td>
              <td class="num">${ms.zone.toUpperCase()} (k=${ms.multiplier})</td>
            </tr>
          `;
        })
        .join("");
    }

    function renderChapter4(s) {
      const tr = state.lang === "tr";
      const top = s.topContributor;
      document.getElementById("rc-watermark").textContent = `${Math.round(top.riskSharePct)}%`;
      document.getElementById("rc-rail-fill").style.height = `${Math.min(100, Math.max(8, top.riskSharePct))}%`;

      document.getElementById("rc-statement").innerHTML = tr
        ? `Portföy riskinin <strong>%${top.riskSharePct.toFixed(1)}'i ${esc(top.ticker)}</strong> pozisyonundan geliyor.`
        : `<strong>${top.riskSharePct.toFixed(1)}%</strong> of total portfolio risk originates from <strong>${esc(top.ticker)}</strong>.`;

      document.getElementById("rc-detail").textContent = tr
        ? `Sermaye dağılımındaki payı %${top.weightPct.toFixed(1)} olmasına rağmen kovaryans etkileşimi (${top.concRatio.toFixed(2)}x yoğunlaşma çarpanı) nedeniyle toplam %99 VaR'ın ${fmtMoney(-top.compVarAmt, false)}'lık dilimini üretir.`
        : `Despite holding ${top.weightPct.toFixed(1)}% of capital, its covariance beta (${top.concRatio.toFixed(2)}x concentration ratio) generates ${fmtMoney(-top.compVarAmt, false)} of total 99% VaR.`;

      const sorted = s.attribution.slice().sort((a, b) => b.riskSharePct - a.riskSharePct);

      document.getElementById("rc-thead").innerHTML = tr
        ? `<th>POZİSYON</th><th class="num">AĞIRLIK</th><th class="num">% RİSK PAYI</th><th class="num">COMP. VaR</th><th class="num">MARGINAL</th><th class="num">INCREMENTAL</th>`
        : `<th>POSITION</th><th class="num">WEIGHT</th><th class="num">% RISK</th><th class="num">COMP. VaR</th><th class="num">MARGINAL</th><th class="num">INCREMENTAL</th>`;

      document.getElementById("rc-tbody").innerHTML = sorted
        .map(
          (r) => `
          <tr>
            <td class="mono"><strong>${esc(r.ticker)}</strong></td>
            <td class="num">${r.weightPct.toFixed(1)}%</td>
            <td class="num ${r.riskSharePct > r.weightPct * 1.15 ? "t-down" : ""}"><strong>${r.riskSharePct.toFixed(1)}%</strong></td>
            <td class="num">-${r.compVarPct.toFixed(2)}%</td>
            <td class="num">-${r.marginalVarPct.toFixed(2)}%</td>
            <td class="num">-${r.incVarPct.toFixed(2)}%</td>
          </tr>
        `
        )
        .join("");

      const maxB = Math.max(35, Math.max.apply(null, sorted.map((r) => Math.max(r.weightPct, r.riskSharePct))) * 1.08);
      document.getElementById("rc-bars-wrap").innerHTML = sorted
        .map((r) => {
          const over = r.riskSharePct > r.weightPct * 1.15;
          return `
            <div class="pt-dual-bar-row">
              <div class="mono" style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:5px;">
                <strong>${esc(r.ticker)}</strong>
                <span>w: ${r.weightPct.toFixed(1)}% · <strong class="${over ? "t-down" : ""}">cVaR: ${r.riskSharePct.toFixed(1)}%</strong></span>
              </div>
              <div class="pt-track" style="margin-bottom:4px;">
                <div class="pt-track-fill" style="width:${((r.weightPct / maxB) * 100).toFixed(1)}%;background:var(--fg-soft);"></div>
              </div>
              <div class="pt-track">
                <div class="pt-track-fill" style="width:${((Math.max(0, r.riskSharePct) / maxB) * 100).toFixed(1)}%;background:${over ? "var(--down)" : "var(--blue)"};"></div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    function renderChapter5(s) {
      const tr = state.lang === "tr";
      const mapIds = {
        gfc2008: "sc-num-2008",
        covid2020: "sc-num-2020",
        rates2022: "sc-num-2022",
        custom: "sc-num-custom"
      };
      Object.keys(mapIds).forEach((k) => {
        const v = s.stress[k].totalPct;
        const el = document.getElementById(mapIds[k]);
        el.textContent = `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;
        el.className = `pt-scen-num ${v < 0 ? "t-down" : "t-up"}`;
      });

      const act = s.stress[state.scenario];
      const names = {
        gfc2008: tr ? "2008 Küresel Finans Krizi (Lehman)" : "2008 Global Financial Crisis",
        covid2020: tr ? "Mart 2020 COVID-19 Likidite Şoku" : "March 2020 COVID-19 Shock",
        rates2022: tr ? "2022 Küresel Faiz Artırım Şoku" : "2022 Global Rate Shock",
        custom: tr ? "Kullanıcının Özel Faktör Senaryosu" : "Custom User Factor Scenario"
      };
      document.getElementById("st-active-heading").textContent = names[state.scenario];
      document.getElementById("st-active-sub").textContent = tr
        ? `Stres Altında FRTB %97,5 ES: -%${act.stressedEsPct.toFixed(2)}`
        : `Stressed FRTB 97.5% ES: -${act.stressedEsPct.toFixed(2)}%`;

      const tl = document.getElementById("st-total-loss");
      tl.textContent = `${act.totalPct >= 0 ? "+" : ""}${act.totalPct.toFixed(2)}%`;
      tl.className = act.totalPct < 0 ? "t-down" : "t-up";
      document.getElementById("st-total-amt").textContent = fmtMoney(act.totalAmt, false);

      document.getElementById("st-thead").innerHTML = tr
        ? `<th>TICKER</th><th class="num">AĞIRLIK</th><th class="num">VARLIK ŞOKU</th><th class="num">PORTFÖY ETKİSİ</th><th class="num">PARASAL P&amp;L</th>`
        : `<th>TICKER</th><th class="num">WEIGHT</th><th class="num">ASSET SHOCK</th><th class="num">PORTFOLIO P&amp;L</th><th class="num">MONETARY</th>`;

      document.getElementById("st-tbody").innerHTML = act.rows
        .map(
          (r) => `
          <tr>
            <td class="mono"><strong>${esc(r.ticker)}</strong></td>
            <td class="num">${r.weightPct.toFixed(1)}%</td>
            <td class="num ${r.shockPct < 0 ? "t-down" : "t-up"}">${r.shockPct >= 0 ? "+" : ""}${r.shockPct.toFixed(1)}%</td>
            <td class="num ${r.contribPct < 0 ? "t-down" : "t-up"}"><strong>${r.contribPct >= 0 ? "+" : ""}${r.contribPct.toFixed(2)}%</strong></td>
            <td class="num">${fmtMoney(r.contribAmt, false)}</td>
          </tr>
        `
        )
        .join("");
    }

    function renderMethodologySwiss() {
      const tr = state.lang === "tr";
      const html = `
        <div class="pt-swiss-row">
          <div class="pt-swiss-label">
            <h3>${tr ? "01 · Matematiksel Formüller" : "01 · Mathematical Formulas"}</h3>
            <p>${tr ? "Portföy varyansı, EWMA, FRTB ES, Euler ayrıştırması ve olasılık oranı testleri." : "Portfolio covariance, EWMA, FRTB ES, Euler attribution, and likelihood ratios."}</p>
          </div>
          <div class="pt-formula-grid">
            <div class="pt-eq-item"><small>${tr ? "PORTFÖY VARYANSI" : "PORTFOLIO VARIANCE"}</small><code>R_p = wᵀr  |  σ_p² = wᵀΣw  |  σ_yıllık = σ_günlük · √252</code></div>
            <div class="pt-eq-item"><small>RISKMETRICS EWMA</small><code>σ²_t = λ·σ²_{t-1} + (1 - λ)·r²_{t-1}   (λ = 0.94)</code></div>
            <div class="pt-eq-item"><small>FRTB 97.5% EXPECTED SHORTFALL</small><code>ES_α = -E[ R_p | R_p ≤ -VaR_α ]   (α = 0.975)</code></div>
            <div class="pt-eq-item"><small>CHOLESKY MONTE CARLO</small><code>Σ = L·Lᵀ ,  r^(k) = μ + L·ε^(k) ,  ε ~ Student-t(ν=5)</code></div>
            <div class="pt-eq-item"><small>EULER COMPONENT VaR</small><code>cVaR_i = w_i · ∂VaR_p/∂w_i = VaR_p · [w_i(Σw)_i / (wᵀΣw)]</code></div>
            <div class="pt-eq-item"><small>KUPIEC &amp; CHRISTOFFERSEN</small><code>LR_cc = LR_uc + LR_ind ~ χ²(2)  (Kritik eşik: 5.991)</code></div>
          </div>
        </div>

        <div class="pt-swiss-row">
          <div class="pt-swiss-label">
            <h3>${tr ? "02 · Temel Varsayımlar" : "02 · Core Assumptions"}</h3>
            <p>${tr ? "Modellerin geçerli kalması için gereken istatistiksel koşullar." : "Statistical conditions required for estimator validity."}</p>
          </div>
          <div class="pt-break-grid">
            <div class="pt-break-item">
              <h4>${tr ? "Doğrusal Delta-Bir Toplamsallık" : "Linear Delta-One Aggregation"}</h4>
              <p>${tr ? "Spot hisse ve fon portföylerinde getiri doğrusal toplanır; doğrusal olmayan opsiyon gaması için tam yeniden değerleme gerekir." : "Exact for linear equity/fund holdings; option gamma convexity requires full revaluation."}</p>
            </div>
            <div class="pt-break-item">
              <h4>${tr ? "√T Zaman Ölçekleme & Sıfır Otokorelasyon" : "√T Scaling & Zero Autocorrelation"}</h4>
              <p>${tr ? "1 günlük riskin 10 günlük FRTB ufkuna √10 ile taşınması getirilerin bağımsız (i.i.d.) dağıldığını varsayar." : "Scaling 1D risk to 10D via √10 assumes independent, un-autocorrelated daily innovations."}</p>
            </div>
          </div>
        </div>

        <div class="pt-swiss-row">
          <div class="pt-swiss-label">
            <h3>${tr ? "03 · Model Nerede Patlar?" : "03 · Where the Model Breaks"}</h3>
            <p>${tr ? "Gerçek piyasa şoklarında standart VaR mimarisinin çöktüğü 4 kritik rejim." : "Four real-world crisis mechanisms that break textbook VaR models."}</p>
          </div>
          <div class="pt-break-grid">
            <div class="pt-break-item">
              <h4 class="t-down">${tr ? "1. Krizde Korelasyonların 1'e Yakınsaması" : "1. Crisis Correlation Convergence (ρ → 1)"}</h4>
              <p>${tr ? "Sakin piyasada 0.25 korelasyonlu varlıklar likidite paniğinde (2008, Mart 2020) aynı anda satılır; normal dönem Σ matrisi çeşitlendirme kalkanını abartır." : "Assets correlated at 0.25 in calm markets jump toward 0.90 during liquidity panics, eroding diversification right when needed."}</p>
            </div>
            <div class="pt-break-item">
              <h4 class="t-down">${tr ? "2. BIST ±%10 Taban/Tavan Marjı & Likidite Kilidi" : "2. BIST ±10% Price Limits & Masked Volatility"}</h4>
              <p>${tr ? "Günlük fiyat limitleri gerçek şoku ardışık taban günlerine yayarak ölçülen volatiliteyi yapay biçimde küçük gösterir ve çıkış likiditesini sıfırlar." : "Daily circuit breakers truncate observed returns across multi-day limit-down locks, suppressing sample volatility while freezing exit liquidity."}</p>
            </div>
            <div class="pt-break-item">
              <h4 class="t-down">${tr ? "3. Sabit Pencere Hayalet Etkisi (Ghost Effect)" : "3. Rolling Window Ghost Effect"}</h4>
              <p>${tr ? "250 günlük pencerede tek bir çöküş günü 251. günde örneklemden çıktığı an piyasa riski değişmediği halde Tarihsel VaR yapay olarak çöker." : "Historical VaR drops abruptly on Day 251 when a prior crash exits the rolling window, regardless of current market risk."}</p>
            </div>
            <div class="pt-break-item">
              <h4 class="t-down">${tr ? "4. Para Politikası & Makro Rejim Kırılmaları" : "4. Structural Monetary Policy Breaks"}</h4>
              <p>${tr ? "Faiz veya kur rejimi sert değiştiğinde son 1–2 yılın ampirik dağılımı geleceği temsil etmez; geriye bakan her model geçiş anında gecikir." : "Abrupt central-bank regime shifts invalidate backward-looking 2-year return distributions."}</p>
            </div>
          </div>
        </div>

        <div class="pt-swiss-row">
          <div class="pt-swiss-label">
            <h3>${tr ? "04 · Veri Kaynağı & Mimari" : "04 · Data Sources & Sync"}</h3>
            <p>${tr ? "Çoklu borsa kapanış senkronizasyonu ve backend veri hattı." : "Multi-exchange close alignment and backend pipeline."}</p>
          </div>
          <div class="pt-break-grid">
            <div class="pt-break-item">
              <h4>${tr ? "Temettü/Bölünme Düzeltmeli Fiyat & TEFAS" : "Adjusted Equity Closes & TEFAS NAV"}</h4>
              <p>${tr ? "BIST, XETRA ve NYSE/NASDAQ payları için temettü/bedelsiz düzeltmeli kapanış serileri; yatırım fonları için TEFAS günlük birim pay değerleri." : "Split- and dividend-adjusted daily closes across BIST, XETRA, and US equities alongside TEFAS daily fund NAVs."}</p>
            </div>
            <div class="pt-break-item">
              <h4>${tr ? "Asenkron Borsa Saatleri & Kur Bazı" : "Asynchronous Clocks & FX Normalization"}</h4>
              <p>${tr ? "BIST (18:10 TSI), XETRA (17:30 CET) ve ABD (16:00 EST) farklı saatlerde kapandığından korelasyon matrisi ortak döviz (USD-ADJ) ve örtüşen pencere ile hizalanır." : "BIST, XETRA, and NYSE close asynchronously; cross-market covariance aligns returns in common currency (USD-ADJ)."}</p>
            </div>
          </div>
        </div>
      `;
      document.getElementById("methodology-swiss-container").innerHTML = html;
    }

    /* ------------------------------------------------------------------
       4. EVENT WIRING
       ------------------------------------------------------------------ */
    function clearPresetActive() {
      document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("is-active"));
    }

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-preset");
        if (!Preview.PRESETS[k]) return;
        state.positions = Preview.PRESETS[k].map((p) => ({ ticker: p.ticker, weight: p.weight }));
        document.querySelectorAll("[data-preset]").forEach((b) => b.classList.toggle("is-active", b === btn));
        updateAll(true);
      });
    });

    function addTicker(rawSym, rawW) {
      const sym = String(rawSym || "").trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, "");
      const w = Math.max(0.5, Math.min(100, Number(rawW) || 10));
      if (!sym) return;
      const found = state.positions.find((p) => p.ticker === sym);
      if (found) found.weight = Number((found.weight + w).toFixed(1));
      else state.positions.push({ ticker: sym, weight: w });
      clearPresetActive();
      updateAll(true);
    }

    document.getElementById("form-add-ticker").addEventListener("submit", (e) => {
      e.preventDefault();
      const ti = document.getElementById("inp-ticker");
      const wi = document.getElementById("inp-weight");
      addTicker(ti.value, wi.value);
      ti.value = "";
      ti.focus();
    });

    document.querySelectorAll("[data-chip]").forEach((c) => {
      c.addEventListener("click", () => addTicker(c.getAttribute("data-chip"), 12));
    });

    document.getElementById("btn-norm").addEventListener("click", () => {
      const sum = state.positions.reduce((s, p) => s + Math.max(0, Number(p.weight) || 0), 0);
      if (sum <= 0) return;
      let acc = 0;
      state.positions.forEach((p, i) => {
        if (i === state.positions.length - 1) p.weight = Number(Math.max(0.1, 100 - acc).toFixed(1));
        else {
          p.weight = Number(((p.weight / sum) * 100).toFixed(1));
          acc += p.weight;
        }
      });
      updateAll(true);
    });

    document.getElementById("btn-eq").addEventListener("click", () => {
      const n = state.positions.length;
      const b = Number((100 / n).toFixed(1));
      let acc = 0;
      state.positions.forEach((p, i) => {
        if (i === n - 1) p.weight = Number((100 - acc).toFixed(1));
        else {
          p.weight = b;
          acc += b;
        }
      });
      clearPresetActive();
      updateAll(true);
    });

    ["ctrl-notional", "ctrl-currency", "ctrl-lookback", "ctrl-horizon", "ctrl-lambda", "ctrl-benchmark"].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener("change", () => {
        state.notional = Math.max(1000, Number(document.getElementById("ctrl-notional").value) || 10000000);
        state.currency = document.getElementById("ctrl-currency").value;
        state.lookback = Number(document.getElementById("ctrl-lookback").value);
        state.horizon = Number(document.getElementById("ctrl-horizon").value);
        state.lambda = Number(document.getElementById("ctrl-lambda").value);
        state.benchmark = document.getElementById("ctrl-benchmark").value;
        updateAll(false);
      });
    });

    document.querySelectorAll("[data-bt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.btModel = btn.getAttribute("data-bt");
        document.querySelectorAll("[data-bt]").forEach((b) => b.classList.toggle("is-active", b === btn));
        if (snap) renderChapter3(snap);
      });
    });

    document.querySelectorAll("[data-scen]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.scenario = btn.getAttribute("data-scen");
        document.querySelectorAll("[data-scen]").forEach((b) => b.classList.toggle("is-active", b === btn));
        if (snap) renderChapter5(snap);
      });
    });

    function wireSlider(id, key, valId, fmt) {
      const sl = document.getElementById(id);
      const vl = document.getElementById(valId);
      sl.addEventListener("input", () => {
        const v = Number(sl.value);
        state.customStress[key] = v;
        vl.textContent = fmt(v);
        state.scenario = "custom";
        document.querySelectorAll("[data-scen]").forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-scen") === "custom"));
        updateAll(false);
      });
    }

    wireSlider("sl-global", "eqGlobal", "val-sl-global", (v) => `${v > 0 ? "+" : ""}${v}%`);
    wireSlider("sl-bist", "eqBist", "val-sl-bist", (v) => `${v > 0 ? "+" : ""}${v}%`);
    wireSlider("sl-rates", "ratesBps", "val-sl-rates", (v) => `${v > 0 ? "+" : ""}${v} bps`);
    wireSlider("sl-fx", "fxPct", "val-sl-fx", (v) => `${v > 0 ? "+" : ""}${v}%`);
    wireSlider("sl-corr", "corrStress", "val-sl-corr", (v) => v.toFixed(2));

    document.getElementById("btn-reset-shocks").addEventListener("click", () => {
      state.customStress = { eqGlobal: -18, eqBist: -22, ratesBps: 200, fxPct: 15, corrStress: 0.85 };
      document.getElementById("sl-global").value = -18;
      document.getElementById("val-sl-global").textContent = "-18%";
      document.getElementById("sl-bist").value = -22;
      document.getElementById("val-sl-bist").textContent = "-22%";
      document.getElementById("sl-rates").value = 200;
      document.getElementById("val-sl-rates").textContent = "+200 bps";
      document.getElementById("sl-fx").value = 15;
      document.getElementById("val-sl-fx").textContent = "+15%";
      document.getElementById("sl-corr").value = 0.85;
      document.getElementById("val-sl-corr").textContent = "0.85";
      state.scenario = "custom";
      document.querySelectorAll("[data-scen]").forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-scen") === "custom"));
      updateAll(false);
    });

    // API Schema Modal
    const modal = document.getElementById("modal-api");
    document.getElementById("btn-api-schema").addEventListener("click", () => {
      if (snap) document.getElementById("pre-api-json").textContent = JSON.stringify(snap.apiSchema, null, 2);
      modal.classList.add("is-open");
    });
    document.getElementById("btn-close-modal").addEventListener("click", () => modal.classList.remove("is-open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("is-open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") modal.classList.remove("is-open");
    });

    // Subtle Restrained Footer Wordmark Scroll Reveal
    const foot = document.getElementById("terminal-footer");
    const wordmark = document.getElementById("footer-wordmark");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduceMotion && foot && wordmark) {
      const onScroll = () => {
        const r = foot.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.85)));
        wordmark.style.transform = `translate3d(0, ${(1 - p) * 28}px, 0)`;
        wordmark.style.opacity = String(0.25 + 0.75 * p);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    function updateAll(rebuildTable) {
      snap = Preview.compute(state);
      if (rebuildTable) renderDesk(snap);
      renderChapter1(snap);
      renderChapter2(snap);
      renderChapter3(snap);
      renderChapter4(snap);
      renderChapter5(snap);
    }

    applyI18n();
    updateAll(true);
  });
})();
