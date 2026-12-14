/**
 * ThetaPane Terminal — Zero-Dependency Institutional Vector SVG Chart Renderers
 * Crisp hairline grids, tabular monospace labels, and dark/light CSS variable bindings.
 */
(function () {
  "use strict";

  function renderVolatilityChart(container, histSeries, ewmaSeries, lambdaVal, lang) {
    if (!container || !histSeries.length) return;
    const W = 580;
    const H = 195;
    const padL = 44;
    const padR = 16;
    const padT = 18;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const all = histSeries.concat(ewmaSeries);
    const minV = Math.max(0, Math.min.apply(null, all) * 0.88);
    const maxV = Math.max.apply(null, all) * 1.1;
    const span = Math.max(1, maxV - minV);

    const xAt = (i) => padL + (i / (histSeries.length - 1)) * plotW;
    const yAt = (v) => padT + plotH - ((v - minV) / span) * plotH;

    const pathHist = histSeries
      .map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
      .join(" ");
    const pathEwma = ewmaSeries
      .map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
      .join(" ");
    const areaEwma = `${pathEwma} L ${xAt(ewmaSeries.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

    const ticks = [0, 0.5, 1].map((f) => minV + f * span);
    const gridHtml = ticks
      .map((tv) => {
        const y = yAt(tv).toFixed(1);
        return `
          <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--svg-grid)" stroke-width="1" />
          <text x="${padL - 6}" y="${Number(y) + 3.5}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">${tv.toFixed(1)}%</text>
        `;
      })
      .join("");

    const lastEwma = ewmaSeries[ewmaSeries.length - 1];
    const lastY = yAt(lastEwma).toFixed(1);
    const lastX = xAt(ewmaSeries.length - 1).toFixed(1);

    container.innerHTML = `
      <div class="tt-chart-legend">
        <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--accent-blue);"></i>EWMA (λ=${lambdaVal})</span>
        <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--fg-soft);"></i>${lang === "tr" ? "Tarihsel Sabit Pencere" : "Historical Rolling"}</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Historical vs EWMA Volatility">
        <defs>
          <linearGradient id="tt-ewma-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent-blue)" stop-opacity="0.24" />
            <stop offset="100%" stop-color="var(--accent-blue)" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridHtml}
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />
        <path d="${areaEwma}" fill="url(#tt-ewma-grad)" />
        <path d="${pathHist}" fill="none" stroke="var(--fg-soft)" stroke-width="1.5" stroke-dasharray="4 3" />
        <path d="${pathEwma}" fill="none" stroke="var(--accent-blue)" stroke-width="2" />
        <circle cx="${lastX}" cy="${lastY}" r="3.4" fill="var(--accent-blue)" />
        <text x="${padL}" y="${H - 7}" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">T-120G</text>
        <text x="${(padL + W - padR) / 2}" y="${H - 7}" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">T-60G</text>
        <text x="${W - padR}" y="${H - 7}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">${lang === "tr" ? "GÜNCEL" : "NOW"}</text>
      </svg>
    `;
  }

  function renderDrawdownChart(container, ddSeries, maxDdPct, lang) {
    if (!container || !ddSeries.length) return;
    const W = 580;
    const H = 195;
    const padL = 44;
    const padR = 16;
    const padT = 18;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const minDd = Math.min(maxDdPct, Math.min.apply(null, ddSeries)) * 1.12;
    const xAt = (i) => padL + (i / (ddSeries.length - 1)) * plotW;
    const yAt = (v) => padT + (Math.abs(v) / Math.max(1, Math.abs(minDd))) * plotH;

    let troughIdx = 0;
    ddSeries.forEach((v, idx) => {
      if (v < ddSeries[troughIdx]) troughIdx = idx;
    });

    const linePath = ddSeries
      .map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
      .join(" ");
    const areaPath = `M ${padL} ${padT} ${ddSeries
      .map((v, i) => `L ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
      .join(" ")} L ${xAt(ddSeries.length - 1).toFixed(1)} ${padT} Z`;

    const ticks = [0, minDd * 0.5, minDd];
    const gridHtml = ticks
      .map((tv) => {
        const y = yAt(tv).toFixed(1);
        return `
          <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--svg-grid)" stroke-width="1" />
          <text x="${padL - 6}" y="${Number(y) + 3.5}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">${tv.toFixed(1)}%</text>
        `;
      })
      .join("");

    const tx = xAt(troughIdx).toFixed(1);
    const ty = yAt(ddSeries[troughIdx]).toFixed(1);

    container.innerHTML = `
      <div class="tt-chart-legend">
        <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--down);"></i>${lang === "tr" ? "Zirveden Geri Çekilme (Underwater %)" : "Underwater Drawdown (%)"}</span>
        <span class="tt-legend-item">Max DD: <strong class="qp-down">${maxDdPct.toFixed(2)}%</strong></span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Portfolio Underwater Drawdown">
        <defs>
          <linearGradient id="tt-dd-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--down)" stop-opacity="0.05" />
            <stop offset="100%" stop-color="var(--down)" stop-opacity="0.32" />
          </linearGradient>
        </defs>
        ${gridHtml}
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--svg-axis)" stroke-width="1.2" />
        <path d="${areaPath}" fill="url(#tt-dd-grad)" />
        <path d="${linePath}" fill="none" stroke="var(--down)" stroke-width="1.8" />
        <circle cx="${tx}" cy="${ty}" r="3.8" fill="var(--down)" />
        <text x="${Math.min(W - 85, Math.max(padL + 10, Number(tx) + 8))}" y="${Math.min(H - 32, Number(ty) + 4)}" font-family="var(--font-mono)" font-size="9.5" font-weight="600" fill="var(--down)">DIP ${maxDdPct.toFixed(1)}%</text>
        <text x="${padL}" y="${H - 7}" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">T-120G</text>
        <text x="${W - padR}" y="${H - 7}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">${lang === "tr" ? "GÜNCEL" : "NOW"}</text>
      </svg>
    `;
  }

  function renderVarDistributionChart(container, snap, focusModelKey, lang) {
    if (!container) return;
    const W = 720;
    const H = 225;
    const padL = 36;
    const padR = 24;
    const padT = 22;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const m = snap.varModels[focusModelKey] || snap.varModels.mc;
    const paramM = snap.varModels.param;
    const sigma = Math.max(0.4, paramM.var99Pct / 2.3263);
    const xMin = -sigma * 4.2;
    const xMax = sigma * 3.6;

    const xToPx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;

    // Build Gaussian curve vs Fat-Tailed skewed Student-t curve
    const N = 130;
    const normPts = [];
    const fatPts = [];
    let maxDensity = 0;

    for (let i = 0; i <= N; i++) {
      const x = xMin + (i / N) * (xMax - xMin);
      const z = x / sigma;
      const pdfNorm = Math.exp(-0.5 * z * z);
      // Skewed Student-t (df=4.5) density shape emphasizing left fat tail
      const skewShift = z < 0 ? z * 0.86 : z * 1.07;
      const pdfFat = Math.pow(1 + (skewShift * skewShift) / 4.5, -2.75) * 1.04;
      if (pdfNorm > maxDensity) maxDensity = pdfNorm;
      if (pdfFat > maxDensity) maxDensity = pdfFat;
      normPts.push({ x, y: pdfNorm });
      fatPts.push({ x, y: pdfFat });
    }

    const yToPx = (d) => padT + plotH - (d / maxDensity) * (plotH - 8);

    const normPath = normPts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xToPx(p.x).toFixed(1)} ${yToPx(p.y).toFixed(1)}`)
      .join(" ");
    const fatPath = fatPts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xToPx(p.x).toFixed(1)} ${yToPx(p.y).toFixed(1)}`)
      .join(" ");
    const fatArea = `${fatPath} L ${xToPx(xMax).toFixed(1)} ${padT + plotH} L ${xToPx(xMin).toFixed(1)} ${padT + plotH} Z`;

    const cutoffVarX = Math.max(padL + 18, Math.min(W - padR - 40, xToPx(-m.var99Pct)));
    const cutoffEsX = Math.max(padL + 10, Math.min(cutoffVarX - 10, xToPx(-m.es975Pct)));

    // Left-tail shaded polygon up to -var99Pct
    const tailPts = fatPts.filter((p) => p.x <= -m.var99Pct);
    let tailPath = "";
    if (tailPts.length > 1) {
      tailPath =
        `M ${xToPx(tailPts[0].x).toFixed(1)} ${padT + plotH} ` +
        tailPts.map((p) => `L ${xToPx(p.x).toFixed(1)} ${yToPx(p.y).toFixed(1)}`).join(" ") +
        ` L ${cutoffVarX.toFixed(1)} ${padT + plotH} Z`;
    }

    container.innerHTML = `
      <div class="tt-chart-legend">
        <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--accent-blue);"></i>${lang === "tr" ? "Kalın Kuyruklu Portföy Yoğunluğu" : "Fat-Tailed Portfolio Density"}</span>
        <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--fg-soft);"></i>${lang === "tr" ? "Parametrik Normal Çan Eğrisi" : "Gaussian Normal Curve"}</span>
        <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--down);"></i>99% VaR (-${m.var99Pct.toFixed(2)}%) &amp; 97.5% FRTB ES (-${m.es975Pct.toFixed(2)}%)</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Return Density VaR and FRTB Expected Shortfall">
        <defs>
          <linearGradient id="tt-dist-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent-blue)" stop-opacity="0.22" />
            <stop offset="100%" stop-color="var(--accent-blue)" stop-opacity="0.0" />
          </linearGradient>
          <linearGradient id="tt-tail-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--down)" stop-opacity="0.45" />
            <stop offset="100%" stop-color="var(--down)" stop-opacity="0.08" />
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT + plotH * 0.33}" x2="${W - padR}" y2="${padT + plotH * 0.33}" stroke="var(--svg-grid)" />
        <line x1="${padL}" y1="${padT + plotH * 0.66}" x2="${W - padR}" y2="${padT + plotH * 0.66}" stroke="var(--svg-grid)" />
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--svg-axis)" />
        <line x1="${xToPx(0).toFixed(1)}" y1="${padT}" x2="${xToPx(0).toFixed(1)}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-dasharray="2 3" />

        <path d="${fatArea}" fill="url(#tt-dist-fill)" />
        ${tailPath ? `<path d="${tailPath}" fill="url(#tt-tail-fill)" />` : ""}
        <path d="${normPath}" fill="none" stroke="var(--fg-soft)" stroke-width="1.5" stroke-dasharray="4 3" />
        <path d="${fatPath}" fill="none" stroke="var(--accent-blue)" stroke-width="2.2" />

        <!-- 99% VaR Line -->
        <line x1="${cutoffVarX.toFixed(1)}" y1="${padT + 6}" x2="${cutoffVarX.toFixed(1)}" y2="${padT + plotH}" stroke="var(--down)" stroke-width="1.6" stroke-dasharray="4 3" />
        <text x="${(cutoffVarX + 6).toFixed(1)}" y="${padT + 16}" font-family="var(--font-mono)" font-size="10" font-weight="600" fill="var(--down)">99% VaR (-${m.var99Pct.toFixed(2)}%)</text>

        <!-- 97.5% ES Expectation Pin -->
        <line x1="${cutoffEsX.toFixed(1)}" y1="${padT + 30}" x2="${cutoffEsX.toFixed(1)}" y2="${padT + plotH}" stroke="#a855f7" stroke-width="1.6" />
        <circle cx="${cutoffEsX.toFixed(1)}" cy="${padT + 30}" r="3.2" fill="#a855f7" />
        <text x="${Math.max(padL, cutoffEsX - 4).toFixed(1)}" y="${padT + 25}" text-anchor="start" font-family="var(--font-mono)" font-size="9.5" font-weight="600" fill="#a855f7">97.5% ES (-${m.es975Pct.toFixed(2)}%)</text>

        <text x="${xToPx(0).toFixed(1)}" y="${H - 9}" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">0.00%</text>
        <text x="${padL}" y="${H - 9}" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">${xMin.toFixed(1)}%</text>
        <text x="${W - padR}" y="${H - 9}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">+${xMax.toFixed(1)}%</text>
      </svg>
    `;
  }

  function renderBacktestChart(container, returnsPct, envPct, hits, modelName, lang) {
    if (!container || !returnsPct.length) return;
    const W = 760;
    const H = 225;
    const padL = 44;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxAbs = Math.max(
      Math.max.apply(null, returnsPct.map(Math.abs)),
      Math.max.apply(null, envPct)
    ) * 1.12;

    const xAt = (i) => padL + (i / (returnsPct.length - 1)) * plotW;
    const yZero = padT + plotH * 0.46;
    const scaleY = (plotH * 0.5) / Math.max(0.5, maxAbs);
    const yAt = (val) => yZero - val * scaleY;

    const barsHtml = returnsPct
      .map((r, i) => {
        const x = xAt(i).toFixed(1);
        const y = yAt(r).toFixed(1);
        const isBreach = hits[i] === 1;
        const color = isBreach
          ? "var(--down)"
          : r >= 0
          ? "rgba(52, 211, 153, 0.42)"
          : "rgba(148, 163, 184, 0.45)";
        const sw = isBreach ? "2.1" : "1.35";
        return `<line x1="${x}" y1="${yZero.toFixed(1)}" x2="${x}" y2="${y}" stroke="${color}" stroke-width="${sw}" />`;
      })
      .join("");

    const envPath = envPct
      .map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(-v).toFixed(1)}`)
      .join(" ");

    const pinsHtml = returnsPct
      .map((r, i) => {
        if (hits[i] !== 1) return "";
        return `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(r).toFixed(1)}" r="3.4" fill="var(--down)" />`;
      })
      .join("");

    container.innerHTML = `
      <div class="tt-chart-legend">
        <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--accent-blue);"></i>-99% VaR ${lang === "tr" ? "Sınırı" : "Envelope"} (${modelName})</span>
        <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--down);"></i>${lang === "tr" ? "VaR Aşımı (İstisna / Breach Günü)" : "VaR Breach (Exception Day)"}</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="250-Day VaR Backtesting PnL vs Envelope">
        <line x1="${padL}" y1="${yAt(maxAbs * 0.6).toFixed(1)}" x2="${W - padR}" y2="${yAt(maxAbs * 0.6).toFixed(1)}" stroke="var(--svg-grid)" />
        <line x1="${padL}" y1="${yZero.toFixed(1)}" x2="${W - padR}" y2="${yZero.toFixed(1)}" stroke="var(--svg-axis)" />
        <line x1="${padL}" y1="${yAt(-maxAbs * 0.6).toFixed(1)}" x2="${W - padR}" y2="${yAt(-maxAbs * 0.6).toFixed(1)}" stroke="var(--svg-grid)" />

        <text x="${padL - 6}" y="${(yAt(maxAbs * 0.6) + 3).toFixed(1)}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">+${(maxAbs * 0.6).toFixed(1)}%</text>
        <text x="${padL - 6}" y="${(yZero + 3).toFixed(1)}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">0.0%</text>
        <text x="${padL - 6}" y="${(yAt(-maxAbs * 0.6) + 3).toFixed(1)}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">-${(maxAbs * 0.6).toFixed(1)}%</text>

        ${barsHtml}
        <path d="${envPath}" fill="none" stroke="var(--accent-blue)" stroke-width="1.8" />
        ${pinsHtml}

        <text x="${padL}" y="${H - 7}" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">GÜN 1</text>
        <text x="${xAt(60).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">GÜN 60</text>
        <text x="${xAt(125).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">GÜN 125</text>
        <text x="${xAt(185).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">GÜN 185</text>
        <text x="${W - padR}" y="${H - 7}" text-anchor="end" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-soft)">GÜN 250</text>
      </svg>
    `;
  }

  function renderAttributionBars(container, rows, lang) {
    if (!container || !rows.length) return;
    const maxVal = Math.max(
      35,
      Math.max.apply(
        null,
        rows.map((r) => Math.max(r.weightPct, Math.abs(r.riskSharePct)))
      ) * 1.08
    );

    const html = rows
      .slice()
      .sort((a, b) => b.riskSharePct - a.riskSharePct)
      .map((r) => {
        const wWidth = Math.min(100, (r.weightPct / maxVal) * 100);
        const rWidth = Math.min(100, (Math.max(0, r.riskSharePct) / maxVal) * 100);
        const isOver = r.riskSharePct > r.weightPct * 1.12;
        return `
          <div style="display:flex;flex-direction:column;gap:5px;padding:8px 0;border-bottom:1px solid var(--border-subtle);">
            <div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:11.5px;">
              <span><strong style="color:var(--fg);">${r.ticker}</strong> <span style="color:var(--fg-soft);font-size:10px;">(${r.concentrationRatio.toFixed(2)}x)</span></span>
              <span>
                <span style="color:var(--fg-muted);">${lang === "tr" ? "Ağırlık" : "Weight"}: ${r.weightPct.toFixed(1)}%</span>
                &nbsp;·&nbsp;
                <strong class="${isOver ? "qp-down" : "qp-up"}">${lang === "tr" ? "Risk Payı" : "Risk Share"}: ${r.riskSharePct.toFixed(1)}%</strong>
              </span>
            </div>
            <div style="display:grid;grid-template-columns:68px 1fr;align-items:center;gap:8px;">
              <span class="mono" style="font-size:10px;color:var(--fg-soft);">${lang === "tr" ? "SERMAYE" : "WEIGHT"}</span>
              <div class="tt-bar-track"><div class="tt-bar-fill" style="width:${wWidth.toFixed(1)}%;background:var(--accent-blue);"></div></div>
            </div>
            <div style="display:grid;grid-template-columns:68px 1fr;align-items:center;gap:8px;">
              <span class="mono" style="font-size:10px;color:var(--fg-soft);">COMP VaR</span>
              <div class="tt-bar-track"><div class="tt-bar-fill" style="width:${rWidth.toFixed(1)}%;background:${isOver ? "var(--down)" : "var(--up)"};"></div></div>
            </div>
          </div>
        `;
      })
      .join("");

    container.innerHTML = html;
  }

  window.ThetaTerminalCharts = {
    renderVolatilityChart,
    renderDrawdownChart,
    renderVarDistributionChart,
    renderBacktestChart,
    renderAttributionBars
  };
})();
