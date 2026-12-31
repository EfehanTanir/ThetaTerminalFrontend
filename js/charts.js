/**
 * ThetaPane Terminal — Responsive Full-Width Financial Vector Chart Suite
 * - 100% container width via ResizeObserver (1:1 pixel viewBox, zero side margins)
 * - Right-hand Y-axis, 5 clean horizontal gridlines (#1C1C1F), right-axis last-value tag
 * - Real trading-calendar dates on X-axis
 * - Interactive vertical crosshair & live top-bar readout on hover
 */
(function () {
  "use strict";

  const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTHS_TR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

  // Shared ResizeObserver so every chart always fills 100% of its actual container pixel width
  const observedContainers = new WeakSet();
  const resizeObserver =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver((entries) => {
          for (const entry of entries) {
            const el = entry.target;
            const w = Math.floor(entry.contentRect.width || el.clientWidth || 0);
            if (w > 40 && typeof el.__ttRenderFn === "function" && Math.abs(w - (el.__ttLastW || 0)) >= 2) {
              el.__ttLastW = w;
              el.__ttRenderFn(w);
            }
          }
        })
      : null;

  function mountResponsive(container, drawWithWidth) {
    if (!container) return;
    container.__ttRenderFn = drawWithWidth;
    if (resizeObserver && !observedContainers.has(container)) {
      observedContainers.add(container);
      resizeObserver.observe(container);
    }
    const w = Math.floor(container.getBoundingClientRect().width || container.clientWidth || 0);
    if (w > 40) {
      container.__ttLastW = w;
      drawWithWidth(w);
    }
  }

  function refreshAllVisibleCharts() {
    ["chart-volatility", "chart-drawdown", "chart-var-density", "chart-backtest"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && typeof el.__ttRenderFn === "function") {
        const w = Math.floor(el.getBoundingClientRect().width || el.clientWidth || 0);
        if (w > 40) {
          el.__ttLastW = w;
          el.__ttRenderFn(w);
        }
      }
    });
  }

  // Generate N real trading days (skipping Sat/Sun) anchored to today
  const dateCache = {};
  function getTradingDates(count) {
    if (dateCache[count]) return dateCache[count];
    const out = new Array(count);
    const cur = new Date();
    cur.setHours(12, 0, 0, 0);
    // Roll back if today is weekend
    while (cur.getDay() === 0 || cur.getDay() === 6) {
      cur.setDate(cur.getDate() - 1);
    }
    for (let i = count - 1; i >= 0; i--) {
      out[i] = new Date(cur.getTime());
      cur.setDate(cur.getDate() - 1);
      while (cur.getDay() === 0 || cur.getDay() === 6) {
        cur.setDate(cur.getDate() - 1);
      }
    }
    dateCache[count] = out;
    return out;
  }

  function fmtAxisDate(d, lang, spanDays) {
    const months = lang === "tr" ? MONTHS_TR : MONTHS_EN;
    const m = months[d.getMonth()];
    if (spanDays >= 200) {
      const yr = String(d.getFullYear()).slice(-2);
      return `${m} '${yr}`;
    }
    const day = String(d.getDate()).padStart(2, "0");
    return `${m} ${day}`;
  }

  function fmtFullDate(d, lang) {
    const months = lang === "tr" ? MONTHS_TR : MONTHS_EN;
    const day = String(d.getDate()).padStart(2, "0");
    return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function buildXAxisTicks(dates, countTicks, xAt, yText, lang, spanDays) {
    const n = dates.length;
    const indices = [];
    for (let k = 0; k < countTicks; k++) {
      indices.push(Math.round((k / (countTicks - 1)) * (n - 1)));
    }
    return indices
      .map((idx, k) => {
        const x = xAt(idx).toFixed(1);
        const anchor = k === 0 ? "start" : k === countTicks - 1 ? "end" : "middle";
        return `
          <line x1="${x}" y1="${yText - 13}" x2="${x}" y2="${yText - 9}" stroke="var(--svg-axis)" stroke-width="1" />
          <text x="${x}" y="${yText}" text-anchor="${anchor}" font-family="var(--font-mono)" font-size="10" fill="var(--fg-muted)">${fmtAxisDate(dates[idx], lang, spanDays)}</text>
        `;
      })
      .join("");
  }

  function resolveDates(count, isoDates) {
    if (Array.isArray(isoDates) && isoDates.length === count) {
      return isoDates.map((s) => {
        const parts = String(s).split("-");
        if (parts.length === 3) {
          return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0);
        }
        return new Date(s);
      });
    }
    return getTradingDates(count);
  }

  /* =========================================================================
     1. HISTORICAL VS. EWMA DYNAMIC VOLATILITY (RIGHT Y-AXIS, 5 TICKS, CROSSHAIR)
     ========================================================================= */
  function renderVolatilityChart(container, histSeries, ewmaSeries, lambdaVal, lang, isoDates) {
    if (!container || !histSeries || !histSeries.length) return;

    // Trim the initial 20-day EWMA / 21D rolling warm-up shelf so the plot starts cleanly
    const warmup = histSeries.length > 40 ? 20 : 0;
    const hSeries = warmup > 0 ? histSeries.slice(warmup) : histSeries;
    const eSeries = warmup > 0 ? ewmaSeries.slice(warmup) : ewmaSeries;
    const dDates = Array.isArray(isoDates) && isoDates.length === histSeries.length && warmup > 0
      ? isoDates.slice(warmup)
      : isoDates;

    mountResponsive(container, (W) => {
      const tr = lang === "tr";
      const H = 205;
      const padL = 8;
      const padR = 58;
      const padT = 14;
      const padB = 26;
      const plotW = Math.max(120, W - padL - padR);
      const plotH = H - padT - padB;
      const rightAxisX = padL + plotW;

      const all = hSeries.concat(eSeries);
      const rawMin = Math.min.apply(null, all);
      const rawMax = Math.max.apply(null, all);
      const padSpan = Math.max(1.5, (rawMax - rawMin) * 0.14);
      const minV = Math.max(0, Math.floor((rawMin - padSpan) * 2) / 2);
      const maxV = Math.ceil((rawMax + padSpan) * 2) / 2;
      const span = Math.max(1, maxV - minV);

      const N = hSeries.length;
      const dates = resolveDates(N, dDates);
      const xAt = (i) => padL + (i / (N - 1)) * plotW;
      const yAt = (v) => padT + plotH - ((v - minV) / span) * plotH;

      const pathHist = hSeries
        .map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
        .join(" ");
      const pathEwma = eSeries
        .map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
        .join(" ");

      // 5 evenly spaced horizontal ticks on the RIGHT Y-axis
      const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => minV + f * span);
      const gridHtml = ticks
        .map((tv) => {
          const y = yAt(tv).toFixed(1);
          return `
            <line x1="${padL}" y1="${y}" x2="${rightAxisX}" y2="${y}" stroke="var(--svg-grid)" stroke-width="1" />
            <text x="${rightAxisX + 7}" y="${Number(y) + 3.5}" text-anchor="start" font-family="var(--font-mono)" font-size="10" fill="var(--fg-muted)">${tv.toFixed(1)}%</text>
          `;
        })
        .join("");

      const lastEwma = eSeries[N - 1];
      const lastHist = hSeries[N - 1];
      const lastY = Math.max(padT + 8, Math.min(padT + plotH - 8, yAt(lastEwma)));
      const tickCount = W > 520 ? 6 : 4;
      const xTicksHtml = buildXAxisTicks(dates, tickCount, xAt, H - 6, lang, N);

      const defaultReadout = `${fmtFullDate(dates[N - 1], lang)} · EWMA: <strong style="color:var(--fg);">${lastEwma.toFixed(2)}%</strong> · ${tr ? "21G Vol" : "21D Roll"}: ${lastHist.toFixed(2)}%`;

      container.innerHTML = `
        <div class="tt-chart-toprow">
          <div class="tt-chart-legend">
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--fg);"></i>EWMA (λ=${lambdaVal})</span>
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--fg-soft);"></i>${tr ? "21G Hareketli Vol" : "21D Rolling Vol"}</span>
          </div>
          <div class="tt-chart-readout" data-ch-readout>${defaultReadout}</div>
        </div>
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;display:block;" role="img" aria-label="Historical vs EWMA Volatility">
          ${gridHtml}
          <line x1="${padL}" y1="${padT + plotH}" x2="${rightAxisX}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />
          <line x1="${rightAxisX}" y1="${padT}" x2="${rightAxisX}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />

          <path d="${pathHist}" fill="none" stroke="var(--fg-soft)" stroke-width="1.3" stroke-dasharray="3 3" />
          <path d="${pathEwma}" fill="none" stroke="var(--fg)" stroke-width="1.5" />

          <!-- Right-Axis Last Value Tag -->
          <g transform="translate(${rightAxisX + 3}, ${(lastY - 8).toFixed(1)})">
            <rect x="0" y="0" width="52" height="16" rx="2" fill="var(--btn-active-bg)" stroke="var(--btn-active-border)" stroke-width="1" />
            <text x="26" y="11.5" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" font-weight="600" fill="var(--fg)">${lastEwma.toFixed(1)}%</text>
          </g>

          ${xTicksHtml}

          <!-- Interactive Crosshair -->
          <line data-ch-v x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--fg-muted)" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <circle data-ch-dot1 cx="0" cy="0" r="3" fill="var(--fg)" stroke="var(--bg)" stroke-width="1.2" style="display:none;" />
          <circle data-ch-dot2 cx="0" cy="0" r="2.5" fill="var(--fg-muted)" stroke="var(--bg)" stroke-width="1" style="display:none;" />
          <rect data-ch-hit x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;" />
        </svg>
      `;

      const hit = container.querySelector("[data-ch-hit]");
      const vLine = container.querySelector("[data-ch-v]");
      const dot1 = container.querySelector("[data-ch-dot1]");
      const dot2 = container.querySelector("[data-ch-dot2]");
      const readout = container.querySelector("[data-ch-readout]");

      hit.addEventListener("mousemove", (e) => {
        const rect = hit.getBoundingClientRect();
        const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const idx = Math.max(0, Math.min(N - 1, Math.round((relX / Math.max(1, rect.width)) * (N - 1))));
        const cx = xAt(idx).toFixed(1);
        vLine.setAttribute("x1", cx);
        vLine.setAttribute("x2", cx);
        vLine.style.display = "block";
        dot1.setAttribute("cx", cx);
        dot1.setAttribute("cy", yAt(eSeries[idx]).toFixed(1));
        dot1.style.display = "block";
        dot2.setAttribute("cx", cx);
        dot2.setAttribute("cy", yAt(hSeries[idx]).toFixed(1));
        dot2.style.display = "block";
        readout.innerHTML = `${fmtFullDate(dates[idx], lang)} · EWMA: <strong style="color:var(--fg);">${eSeries[idx].toFixed(2)}%</strong> · ${tr ? "21G Vol" : "21D Roll"}: ${hSeries[idx].toFixed(2)}%`;
      });

      hit.addEventListener("mouseleave", () => {
        vLine.style.display = "none";
        dot1.style.display = "none";
        dot2.style.display = "none";
        readout.innerHTML = defaultReadout;
      });
    });
  }

  /* =========================================================================
     2. UNDERWATER MAX DRAWDOWN (0.0% BASELINE, SUBTLE RED AREA, TROUGH BELOW)
     ========================================================================= */
  function renderDrawdownChart(container, ddSeries, maxDdPct, lang, isoDates) {
    if (!container || !ddSeries || !ddSeries.length) return;

    mountResponsive(container, (W) => {
      const tr = lang === "tr";
      const H = 205;
      const padL = 8;
      const padR = 58;
      const padT = 16;
      const padB = 26;
      const plotW = Math.max(120, W - padL - padR);
      const plotH = H - padT - padB;
      const rightAxisX = padL + plotW;

      const N = ddSeries.length;
      const dates = resolveDates(N, isoDates);

      let troughIdx = 0;
      ddSeries.forEach((v, idx) => {
        if (v < ddSeries[troughIdx]) troughIdx = idx;
      });
      const seriesTrough = ddSeries[troughIdx];
      // Leave ~22% bottom headroom inside plot so TROUGH label sits cleanly BELOW the curve
      const axisMinDd = Math.min(-4, Math.min(maxDdPct, seriesTrough) * 1.28);

      const xAt = (i) => padL + (i / (N - 1)) * plotW;
      const yAt = (v) => padT + (Math.abs(v) / Math.max(0.5, Math.abs(axisMinDd))) * plotH;
      const yZero = yAt(0);

      const linePath = ddSeries
        .map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
        .join(" ");
      const areaPath =
        `M ${xAt(0).toFixed(1)} ${yZero.toFixed(1)} ` +
        ddSeries.map((v, i) => `L ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`).join(" ") +
        ` L ${xAt(N - 1).toFixed(1)} ${yZero.toFixed(1)} Z`;

      // 5 evenly spaced right-axis ticks (0.0% down to axisMinDd)
      const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * axisMinDd);
      const gridHtml = ticks
        .map((tv, idx) => {
          const y = yAt(tv).toFixed(1);
          const isZero = idx === 0;
          return `
            <line x1="${padL}" y1="${y}" x2="${rightAxisX}" y2="${y}" stroke="${isZero ? "var(--border-strong)" : "var(--svg-grid)"}" stroke-width="${isZero ? "1.3" : "1"}" />
            <text x="${rightAxisX + 7}" y="${Number(y) + 3.5}" text-anchor="start" font-family="var(--font-mono)" font-size="10" fill="${isZero ? "var(--fg)" : "var(--fg-muted)"}">${tv.toFixed(1)}%</text>
          `;
        })
        .join("");

      const tx = xAt(troughIdx);
      const ty = yAt(seriesTrough);
      const troughLabelX = Math.max(padL + 48, Math.min(rightAxisX - 52, tx));
      const troughLabelY = Math.min(padT + plotH - 4, ty + 15);

      const lastDd = ddSeries[N - 1];
      const lastY = Math.max(padT + 8, Math.min(padT + plotH - 8, yAt(lastDd)));
      const tickCount = W > 520 ? 6 : 4;
      const xTicksHtml = buildXAxisTicks(dates, tickCount, xAt, H - 6, lang, N);

      const defaultReadout = `${fmtFullDate(dates[N - 1], lang)} · ${tr ? "Güncel DD" : "Current DD"}: <strong class="qp-down">${lastDd.toFixed(2)}%</strong> · Max DD: <strong class="qp-down">${maxDdPct.toFixed(2)}%</strong>`;

      container.innerHTML = `
        <div class="tt-chart-toprow">
          <div class="tt-chart-legend">
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--down);"></i>${tr ? "Zirveden Çekilme (%)" : "Underwater Drawdown (%)"}</span>
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--border-strong);"></i>0.0% HWM</span>
          </div>
          <div class="tt-chart-readout" data-ch-readout>${defaultReadout}</div>
        </div>
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;display:block;" role="img" aria-label="Portfolio Underwater Drawdown">
          ${gridHtml}
          <line x1="${padL}" y1="${padT + plotH}" x2="${rightAxisX}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />
          <line x1="${rightAxisX}" y1="${padT}" x2="${rightAxisX}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />

          <!-- Subtle Red Underwater Area Fill -->
          <path d="${areaPath}" fill="rgba(229, 72, 77, 0.10)" />
          <path d="${linePath}" fill="none" stroke="var(--down)" stroke-width="1.5" />

          <!-- Trough Marker & Label cleanly placed in bottom clearance below curve -->
          <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="2.8" fill="var(--down)" />
          <text x="${troughLabelX.toFixed(1)}" y="${troughLabelY.toFixed(1)}" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" font-weight="600" fill="var(--down)">${tr ? "DİP" : "TROUGH"} ${seriesTrough.toFixed(2)}%</text>

          <!-- Right-Axis Last Value Tag -->
          <g transform="translate(${rightAxisX + 3}, ${(lastY - 8).toFixed(1)})">
            <rect x="0" y="0" width="52" height="16" rx="2" fill="var(--down-bg)" stroke="var(--down-border)" stroke-width="1" />
            <text x="26" y="11.5" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" font-weight="600" fill="var(--down)">${lastDd.toFixed(1)}%</text>
          </g>

          ${xTicksHtml}

          <!-- Interactive Crosshair -->
          <line data-ch-v x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--fg-muted)" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <circle data-ch-dot cx="0" cy="0" r="3" fill="var(--down)" stroke="var(--bg)" stroke-width="1.2" style="display:none;" />
          <rect data-ch-hit x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;" />
        </svg>
      `;

      const hit = container.querySelector("[data-ch-hit]");
      const vLine = container.querySelector("[data-ch-v]");
      const dot = container.querySelector("[data-ch-dot]");
      const readout = container.querySelector("[data-ch-readout]");

      hit.addEventListener("mousemove", (e) => {
        const rect = hit.getBoundingClientRect();
        const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const idx = Math.max(0, Math.min(N - 1, Math.round((relX / Math.max(1, rect.width)) * (N - 1))));
        const cx = xAt(idx).toFixed(1);
        vLine.setAttribute("x1", cx);
        vLine.setAttribute("x2", cx);
        vLine.style.display = "block";
        dot.setAttribute("cx", cx);
        dot.setAttribute("cy", yAt(ddSeries[idx]).toFixed(1));
        dot.style.display = "block";
        readout.innerHTML = `${fmtFullDate(dates[idx], lang)} · Drawdown: <strong class="qp-down">${ddSeries[idx].toFixed(2)}%</strong> · Max DD: <strong class="qp-down">${maxDdPct.toFixed(2)}%</strong>`;
      });

      hit.addEventListener("mouseleave", () => {
        vLine.style.display = "none";
        dot.style.display = "none";
        readout.innerHTML = defaultReadout;
      });
    });
  }

  /* =========================================================================
     3. RETURN DENSITY: 99% VaR & 97.5% FRTB ES (7+ SYMMETRIC TICKS, NO LABEL OVERLAP)
     ========================================================================= */
  function renderVarDistributionChart(container, snap, focusModelKey, lang) {
    if (!container || !snap) return;

    mountResponsive(container, (W) => {
      const tr = lang === "tr";
      const H = 225;
      const padL = 16;
      const padR = 52;
      const padT = 16;
      const padB = 26;
      const plotW = Math.max(140, W - padL - padR);
      const plotH = H - padT - padB;
      const rightAxisX = padL + plotW;

      const m = snap.varModels[focusModelKey] || snap.varModels.mc;
      const paramM = snap.varModels.param;
      const mu = Number.isFinite(snap.varModels.horizonMeanPct) ? snap.varModels.horizonMeanPct : 0.0;
      const sigma = Math.max(
        0.25,
        Number.isFinite(snap.varModels.horizonSigmaPct)
          ? snap.varModels.horizonSigmaPct
          : paramM.var99Pct / 2.326348
      );
      // Exact variance-matched Student-t(nu=5) PDF:
      // s = sigma * sqrt((nu - 2) / nu), c = Gamma((nu+1)/2) / (sqrt(nu*pi) * Gamma(nu/2)) = 8 / (3*pi*sqrt(5))
      const nu = 5;
      const tScale = sigma * Math.sqrt((nu - 2) / nu);
      const tConst = 8 / (3 * Math.PI * Math.sqrt(5));

      // Symmetric range guaranteeing >= 7 clean ticks (e.g. -6%, -4%, -2%, 0%, +2%, +4%, +6%)
      const neededExtent = Math.max(6.4, Math.abs(mu) + sigma * 4.1, m.es975Pct * 1.45, m.var99Pct * 1.45);
      let tickStep = 2;
      if (neededExtent > 10 && neededExtent <= 16) tickStep = 4;
      else if (neededExtent > 16) tickStep = 5;
      const halfSteps = Math.max(3, Math.ceil(neededExtent / tickStep));
      const xMax = halfSteps * tickStep + tickStep * 0.35;
      const xMin = -xMax;

      const xToPx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
      const pxToX = (px) => xMin + ((px - padL) / plotW) * (xMax - xMin);

      const SAMPLES = 180;
      const normPts = [];
      const fatPts = [];
      let maxDensity = 0;

      function evalPdf(x) {
        const z = (x - mu) / sigma;
        const pdfNorm = Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
        const t = (x - mu) / tScale;
        const pdfFat = (tConst / tScale) * Math.pow(1 + (t * t) / nu, -3);
        return { pdfNorm, pdfFat };
      }

      for (let i = 0; i <= SAMPLES; i++) {
        const x = xMin + (i / SAMPLES) * (xMax - xMin);
        const { pdfNorm, pdfFat } = evalPdf(x);
        if (pdfNorm > maxDensity) maxDensity = pdfNorm;
        if (pdfFat > maxDensity) maxDensity = pdfFat;
        normPts.push({ x, y: pdfNorm });
        fatPts.push({ x, y: pdfFat });
      }

      const yMax = maxDensity * 1.12;
      const yToPx = (d) => padT + plotH - (d / yMax) * plotH;

      const normPath = normPts
        .map((p, i) => `${i === 0 ? "M" : "L"} ${xToPx(p.x).toFixed(1)} ${yToPx(p.y).toFixed(1)}`)
        .join(" ");
      const fatPath = fatPts
        .map((p, i) => `${i === 0 ? "M" : "L"} ${xToPx(p.x).toFixed(1)} ${yToPx(p.y).toFixed(1)}`)
        .join(" ");

      const cutoffVarX = Math.max(padL + 16, Math.min(rightAxisX - 24, xToPx(-m.var99Pct)));
      const cutoffEsX = Math.max(padL + 12, Math.min(rightAxisX - 24, xToPx(-m.es975Pct)));

      // Exact left-tail fill to the left of -VaR with rgba(229, 72, 77, 0.18)
      const tailPts = fatPts.filter((p) => p.x <= -m.var99Pct);
      const varPdfAtCutoff = evalPdf(-m.var99Pct).pdfFat;
      let tailPath = "";
      if (tailPts.length >= 1) {
        tailPath =
          `M ${xToPx(tailPts[0].x).toFixed(1)} ${(padT + plotH).toFixed(1)} ` +
          tailPts.map((p) => `L ${xToPx(p.x).toFixed(1)} ${yToPx(p.y).toFixed(1)}`).join(" ") +
          ` L ${cutoffVarX.toFixed(1)} ${yToPx(varPdfAtCutoff).toFixed(1)}` +
          ` L ${cutoffVarX.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
      }

      // 5 horizontal Y-axis gridlines + right-side PDF density scale
      const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);
      const yGridHtml = yTicks
        .map((tv) => {
          const y = yToPx(tv).toFixed(1);
          return `
            <line x1="${padL}" y1="${y}" x2="${rightAxisX}" y2="${y}" stroke="var(--svg-grid)" stroke-width="1" />
            <text x="${rightAxisX + 7}" y="${Number(y) + 3.5}" text-anchor="start" font-family="var(--font-mono)" font-size="9.5" fill="var(--fg-muted)">${tv.toFixed(2)}</text>
          `;
        })
        .join("");

      // >= 7 symmetric X-axis ticks (-6%, -4%, -2%, 0%, +2%, +4%, +6%)
      const xTickValues = [];
      for (let v = -halfSteps * tickStep; v <= halfSteps * tickStep; v += tickStep) {
        xTickValues.push(v);
      }
      const xTicksHtml = xTickValues
        .map((tv) => {
          const x = xToPx(tv).toFixed(1);
          const lbl = tv > 0 ? `+${tv}%` : `${tv}%`;
          return `
            <line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + plotH}" stroke="${tv === 0 ? "var(--svg-axis)" : "var(--svg-grid)"}" stroke-width="1" ${tv === 0 ? 'stroke-dasharray="2 3"' : ""} />
            <line x1="${x}" y1="${padT + plotH}" x2="${x}" y2="${padT + plotH + 4}" stroke="var(--svg-axis)" stroke-width="1" />
            <text x="${x}" y="${H - 6}" text-anchor="middle" font-family="var(--font-mono)" font-size="10" fill="${tv === 0 ? "var(--fg)" : "var(--fg-muted)"}">${lbl}</text>
          `;
        })
        .join("");

      // Collision-free leader-line placement for 99% VaR (top right) and 97.5% ES (lower left, or lower right if near left wall)
      const varLabelY = padT + 14;
      const esLabelY = padT + 36;
      const esFitsLeft = cutoffEsX - padL >= 132 && cutoffEsX <= cutoffVarX + 4;
      const esLeaderX2 = esFitsLeft ? cutoffEsX - 10 : cutoffEsX + 10;
      const esTextX = esFitsLeft ? cutoffEsX - 13 : cutoffEsX + 13;
      const esAnchor = esFitsLeft ? "end" : "start";

      const defaultReadout = `99% VaR: <strong class="qp-down">-${m.var99Pct.toFixed(2)}%</strong> · 97.5% FRTB ES: <strong class="qp-warn">-${m.es975Pct.toFixed(2)}%</strong>`;

      container.innerHTML = `
        <div class="tt-chart-toprow">
          <div class="tt-chart-legend">
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--fg);"></i>${tr ? "Kalın Kuyruklu Yoğunluk" : "Fat-Tailed Density"}</span>
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--fg-soft);"></i>${tr ? "Normal Eğri" : "Gaussian"}</span>
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--down);"></i>99% VaR</span>
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--warn);"></i>97.5% ES</span>
          </div>
        </div>
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;display:block;" role="img" aria-label="Return Density VaR and FRTB Expected Shortfall">
          ${yGridHtml}
          ${xTicksHtml}
          <line x1="${padL}" y1="${padT + plotH}" x2="${rightAxisX}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />
          <line x1="${rightAxisX}" y1="${padT}" x2="${rightAxisX}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />

          <!-- Left-Tail Area Left of -VaR -->
          ${tailPath ? `<path d="${tailPath}" fill="rgba(229, 72, 77, 0.18)" />` : ""}
          <path d="${normPath}" fill="none" stroke="var(--fg-soft)" stroke-width="1.25" stroke-dasharray="3 3" />
          <path d="${fatPath}" fill="none" stroke="var(--fg)" stroke-width="1.5" />

          <!-- 99% VaR Cutoff (Upper-Right Leader Label) -->
          <line x1="${cutoffVarX.toFixed(1)}" y1="${padT + 6}" x2="${cutoffVarX.toFixed(1)}" y2="${padT + plotH}" stroke="var(--down)" stroke-width="1.5" stroke-dasharray="3 3" />
          <line x1="${cutoffVarX.toFixed(1)}" y1="${varLabelY - 3}" x2="${(cutoffVarX + 10).toFixed(1)}" y2="${varLabelY - 3}" stroke="var(--down)" stroke-width="1.2" />
          <circle cx="${cutoffVarX.toFixed(1)}" cy="${varLabelY - 3}" r="2.4" fill="var(--down)" />
          <text x="${(cutoffVarX + 13).toFixed(1)}" y="${varLabelY}" text-anchor="start" font-family="var(--font-mono)" font-size="10" font-weight="600" fill="var(--down)">99% VaR (-${m.var99Pct.toFixed(2)}%)</text>

          <!-- 97.5% ES Pin (Lower Leader Label — Zero Collision) -->
          <line x1="${cutoffEsX.toFixed(1)}" y1="${esLabelY - 3}" x2="${cutoffEsX.toFixed(1)}" y2="${padT + plotH}" stroke="var(--warn)" stroke-width="1.5" />
          <line x1="${cutoffEsX.toFixed(1)}" y1="${esLabelY - 3}" x2="${esLeaderX2.toFixed(1)}" y2="${esLabelY - 3}" stroke="var(--warn)" stroke-width="1.2" />
          <circle cx="${cutoffEsX.toFixed(1)}" cy="${esLabelY - 3}" r="2.6" fill="var(--warn)" />
          <text x="${esTextX.toFixed(1)}" y="${esLabelY}" text-anchor="${esAnchor}" font-family="var(--font-mono)" font-size="10" font-weight="600" fill="var(--warn)">97.5% ES (-${m.es975Pct.toFixed(2)}%)</text>

          <!-- Interactive Crosshair -->
          <line data-ch-v x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--fg-muted)" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <circle data-ch-dot cx="0" cy="0" r="3" fill="var(--fg)" stroke="var(--bg)" stroke-width="1.2" style="display:none;" />
          <rect data-ch-hit x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;" />
        </svg>
      `;

      const hit = container.querySelector("[data-ch-hit]");
      const vLine = container.querySelector("[data-ch-v]");
      const dot = container.querySelector("[data-ch-dot]");
      const readout = document.getElementById("var-density-readout");
      if (readout) readout.innerHTML = defaultReadout;

      hit.addEventListener("mousemove", (e) => {
        const rect = hit.getBoundingClientRect();
        const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const px = padL + (relX / Math.max(1, rect.width)) * plotW;
        const xVal = pxToX(px);
        const { pdfNorm, pdfFat } = evalPdf(xVal);
        const inTail = xVal <= -m.var99Pct;

        vLine.setAttribute("x1", px.toFixed(1));
        vLine.setAttribute("x2", px.toFixed(1));
        vLine.style.display = "block";
        dot.setAttribute("cx", px.toFixed(1));
        dot.setAttribute("cy", yToPx(pdfFat).toFixed(1));
        dot.setAttribute("fill", inTail ? "var(--down)" : "var(--fg)");
        dot.style.display = "block";

        const sign = xVal > 0 ? "+" : "";
        if (readout) {
          readout.innerHTML = `${tr ? "Getiri" : "Return"}: <strong class="${inTail ? "qp-down" : xVal >= 0 ? "qp-up" : ""}">${sign}${xVal.toFixed(2)}%</strong> · Student-t PDF: <strong>${pdfFat.toFixed(3)}</strong> · Gauss: <strong>${pdfNorm.toFixed(3)}</strong>${inTail ? ` · <strong class="qp-down">[TAIL &lt; -VaR]</strong>` : ""}`;
        }
      });

      hit.addEventListener("mouseleave", () => {
        vLine.style.display = "none";
        dot.style.display = "none";
        if (readout) readout.innerHTML = defaultReadout;
      });
    });
  }

  /* =========================================================================
     4. BACKTESTING 250D DAILY P&L VS DYNAMIC 99% VaR (VISIBLE BARS, BREACH PINS)
     ========================================================================= */
  function renderBacktestChart(container, returnsPct, envPct, hits, modelName, lang, isoDates) {
    if (!container || !returnsPct || !returnsPct.length) return;

    mountResponsive(container, (W) => {
      const tr = lang === "tr";
      const H = 225;
      const padL = 8;
      const padR = 58;
      const padT = 14;
      const padB = 26;
      const plotW = Math.max(140, W - padL - padR);
      const plotH = H - padT - padB;
      const rightAxisX = padL + plotW;

      const N = returnsPct.length;
      const dates = resolveDates(N, isoDates);

      const rawMaxAbs = Math.max(
        Math.max.apply(null, returnsPct.map(Math.abs)),
        Math.max.apply(null, envPct)
      );
      const maxAbs = Math.ceil(rawMaxAbs * 1.18 * 2) / 2;

      const xAt = (i) => padL + (i / (N - 1)) * plotW;
      const yAt = (val) => padT + ((maxAbs - val) / (2 * maxAbs)) * plotH;
      const yZero = yAt(0);

      // 5 clean symmetric right-axis ticks: +maxAbs, +maxAbs/2, 0.0%, -maxAbs/2, -maxAbs
      const ticks = [maxAbs, maxAbs * 0.5, 0, -maxAbs * 0.5, -maxAbs];
      const gridHtml = ticks
        .map((tv) => {
          const y = yAt(tv).toFixed(1);
          const isZero = Math.abs(tv) < 1e-6;
          const lbl = tv > 0 ? `+${tv.toFixed(1)}%` : `${tv.toFixed(1)}%`;
          return `
            <line x1="${padL}" y1="${y}" x2="${rightAxisX}" y2="${y}" stroke="${isZero ? "var(--border-strong)" : "var(--svg-grid)"}" stroke-width="${isZero ? "1.35" : "1"}" />
            <text x="${rightAxisX + 7}" y="${Number(y) + 3.5}" text-anchor="start" font-family="var(--font-mono)" font-size="10" fill="${isZero ? "var(--fg)" : "var(--fg-muted)"}">${lbl}</text>
          `;
        })
        .join("");

      const barW = Math.max(1.35, Math.min(3.0, (plotW / N) * 0.58)).toFixed(2);
      const breachW = Math.max(2.2, Math.min(3.8, (plotW / N) * 0.85)).toFixed(2);

      const barsHtml = returnsPct
        .map((r, i) => {
          const x = xAt(i).toFixed(1);
          const y = yAt(r).toFixed(1);
          const isBreach = hits[i] === 1;
          if (isBreach) {
            return `<line x1="${x}" y1="${yZero.toFixed(1)}" x2="${x}" y2="${y}" stroke="var(--down)" stroke-width="${breachW}" />`;
          }
          return `<line x1="${x}" y1="${yZero.toFixed(1)}" x2="${x}" y2="${y}" stroke="#52525B" stroke-opacity="0.92" stroke-width="${barW}" />`;
        })
        .join("");

      const envPath = envPct
        .map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(-v).toFixed(1)}`)
        .join(" ");

      // Breach bottom dot positioned distinctly below the tip of the red breach bar
      const pinsHtml = returnsPct
        .map((r, i) => {
          if (hits[i] !== 1) return "";
          const dotY = Math.min(padT + plotH - 3, yAt(r) + 5);
          return `<circle cx="${xAt(i).toFixed(1)}" cy="${dotY.toFixed(1)}" r="3" fill="var(--down)" />`;
        })
        .join("");

      const lastVar = -envPct[N - 1];
      const lastVarY = Math.max(padT + 8, Math.min(padT + plotH - 8, yAt(lastVar)));
      const breachTotal = hits.reduce((a, b) => a + b, 0);
      const tickCount = W > 560 ? 6 : 4;
      const xTicksHtml = buildXAxisTicks(dates, tickCount, xAt, H - 6, lang, N);

      const defaultReadout = `${fmtFullDate(dates[N - 1], lang)} · -99% VaR: <strong style="color:var(--fg);">${lastVar.toFixed(2)}%</strong> · ${tr ? "Toplam Aşım" : "Exceptions"}: <strong class="${breachTotal <= 4 ? "qp-up" : breachTotal <= 9 ? "qp-warn" : "qp-down"}">${breachTotal} / ${N}</strong>`;

      container.innerHTML = `
        <div class="tt-chart-toprow">
          <div class="tt-chart-legend">
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:#52525B;height:6px;width:6px;"></i>${tr ? "Günlük P&L" : "Daily P&L"}</span>
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--fg);"></i>-99% VaR (${modelName})</span>
            <span class="tt-legend-item"><i class="tt-legend-swatch" style="background:var(--down);"></i>${tr ? "VaR Aşımı" : "VaR Breach"}</span>
          </div>
          <div class="tt-chart-readout" data-ch-readout>${defaultReadout}</div>
        </div>
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;display:block;" role="img" aria-label="250-Day VaR Backtesting PnL vs Envelope">
          ${gridHtml}
          <line x1="${padL}" y1="${padT + plotH}" x2="${rightAxisX}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />
          <line x1="${rightAxisX}" y1="${padT}" x2="${rightAxisX}" y2="${padT + plotH}" stroke="var(--svg-axis)" stroke-width="1" />

          ${barsHtml}
          <path d="${envPath}" fill="none" stroke="var(--fg)" stroke-width="1.5" />
          ${pinsHtml}

          <!-- Right-Axis Last Value Tag for -99% VaR Envelope -->
          <g transform="translate(${rightAxisX + 3}, ${(lastVarY - 8).toFixed(1)})">
            <rect x="0" y="0" width="52" height="16" rx="2" fill="var(--btn-active-bg)" stroke="var(--btn-active-border)" stroke-width="1" />
            <text x="26" y="11.5" text-anchor="middle" font-family="var(--font-mono)" font-size="9.5" font-weight="600" fill="var(--fg)">${lastVar.toFixed(2)}%</text>
          </g>

          ${xTicksHtml}

          <!-- Interactive Crosshair -->
          <line data-ch-v x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="var(--fg-muted)" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <circle data-ch-dot1 cx="0" cy="0" r="3" fill="var(--fg)" stroke="var(--bg)" stroke-width="1.2" style="display:none;" />
          <circle data-ch-dot2 cx="0" cy="0" r="2.6" fill="var(--fg)" stroke="var(--bg)" stroke-width="1" style="display:none;" />
          <rect data-ch-hit x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;" />
        </svg>
      `;

      const hit = container.querySelector("[data-ch-hit]");
      const vLine = container.querySelector("[data-ch-v]");
      const dot1 = container.querySelector("[data-ch-dot1]");
      const dot2 = container.querySelector("[data-ch-dot2]");
      const readout = container.querySelector("[data-ch-readout]");

      hit.addEventListener("mousemove", (e) => {
        const rect = hit.getBoundingClientRect();
        const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const idx = Math.max(0, Math.min(N - 1, Math.round((relX / Math.max(1, rect.width)) * (N - 1))));
        const cx = xAt(idx).toFixed(1);
        const rVal = returnsPct[idx];
        const vVal = -envPct[idx];
        const isBreach = hits[idx] === 1;

        vLine.setAttribute("x1", cx);
        vLine.setAttribute("x2", cx);
        vLine.style.display = "block";

        dot1.setAttribute("cx", cx);
        dot1.setAttribute("cy", yAt(rVal).toFixed(1));
        dot1.setAttribute("fill", isBreach ? "var(--down)" : rVal >= 0 ? "var(--up)" : "var(--fg)");
        dot1.style.display = "block";

        dot2.setAttribute("cx", cx);
        dot2.setAttribute("cy", yAt(vVal).toFixed(1));
        dot2.style.display = "block";

        const sign = rVal > 0 ? "+" : "";
        const pnlCls = isBreach ? "qp-down" : rVal >= 0 ? "qp-up" : "";
        readout.innerHTML = `${fmtFullDate(dates[idx], lang)} · P&amp;L: <strong class="${pnlCls}">${sign}${rVal.toFixed(2)}%</strong> · 99% VaR: ${vVal.toFixed(2)}%${isBreach ? ` · <strong class="qp-down">[BREACH]</strong>` : ""}`;
      });

      hit.addEventListener("mouseleave", () => {
        vLine.style.display = "none";
        dot1.style.display = "none";
        dot2.style.display = "none";
        readout.innerHTML = defaultReadout;
      });
    });
  }

  /* =========================================================================
     5. RISK ATTRIBUTION DUAL BARS (CAPITAL WEIGHT VS EULER COMPONENT VaR)
     ========================================================================= */
  function renderAttributionBars(container, rows, lang) {
    if (!container || !rows || !rows.length) return;
    const tr = lang === "tr";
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
        const rWidth = Math.min(100, (Math.max(0, Math.abs(r.riskSharePct)) / maxVal) * 100);
        const isOver = r.riskSharePct > r.weightPct * 1.15;
        const isHedge = r.riskSharePct <= 0 || r.concentrationRatio < 0.75;
        const barColor = isOver ? "var(--down)" : isHedge ? "var(--up)" : "var(--fg)";
        const shareCls = isOver ? "qp-down" : isHedge ? "qp-up" : "";
        return `
          <div style="display:flex;flex-direction:column;gap:4px;padding:7px 0;border-bottom:1px solid var(--border-subtle);">
            <div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:11px;font-variant-numeric:tabular-nums;">
              <span><strong style="color:var(--fg);">${r.ticker}</strong> <span style="color:var(--fg-muted);font-size:10px;">(${r.concentrationRatio.toFixed(2)}x)</span></span>
              <span>
                <span style="color:var(--fg-muted);">${tr ? "Ağırlık" : "Wt"}: ${r.weightPct.toFixed(1)}%</span>
                &nbsp;·&nbsp;
                <strong class="${shareCls}" style="color:var(--fg);">cVaR: ${r.riskSharePct.toFixed(1)}%</strong>
              </span>
            </div>
            <div style="display:grid;grid-template-columns:56px 1fr;align-items:center;gap:8px;">
              <span class="mono" style="font-size:9.5px;color:var(--fg-muted);">${tr ? "AĞIRLIK" : "WEIGHT"}</span>
              <div class="tt-bar-track"><div class="tt-bar-fill" style="width:${wWidth.toFixed(1)}%;background:#52525B;"></div></div>
            </div>
            <div style="display:grid;grid-template-columns:56px 1fr;align-items:center;gap:8px;">
              <span class="mono" style="font-size:9.5px;color:var(--fg-muted);">cVaR %</span>
              <div class="tt-bar-track"><div class="tt-bar-fill" style="width:${rWidth.toFixed(1)}%;background:${barColor};"></div></div>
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
    renderAttributionBars,
    refreshAllVisibleCharts
  };
})();
