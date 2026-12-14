/**
 * ThetaPane Terminal Main Application Orchestrator (`terminal.thetapane.com`)
 * - Multi-Asset Portfolio Builder (Ticker + Weight CRUD, Normalize 100%, 1/N, Presets)
 * - Live Synchronization across all 6 Quantitative Modules:
 *   01. Volatility (Hist + EWMA), Max Drawdown, Beta, Sharpe/Sortino & Correlation Matrix
 *   02. VaR & Expected Shortfall (Historical, Parametric, Monte Carlo · FRTB 99% VaR & 97.5% ES)
 *   03. Backtesting (Kupiec POF, Christoffersen Independence/CC, Basel Traffic Light)
 *   04. Stress Testing (2008 GFC, Mar 2020 COVID, 2022 Rate Shock + Custom Factor Builder)
 *   05. Risk Attribution (Euler Component VaR, Marginal VaR, Incremental VaR)
 *   06. Methodology (Formulas, Core Assumptions, Model Breakdowns, Data Sources)
 * - Bilingual TR / EN & Dark / Light Theme (synced with thetapane.com via `qp-theme`)
 */
(function () {
  "use strict";

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  document.addEventListener("DOMContentLoaded", () => {
    const Engine = window.ThetaTerminalEngine;
    const Charts = window.ThetaTerminalCharts;

    const state = {
      lang: (function () {
        try {
          return localStorage.getItem("qp-lang") === "en" ? "en" : "tr";
        } catch (_) {
          return "tr";
        }
      })(),
      activeView: "overview",
      activePreset: "bistGlobal",
      notional: 10000000,
      currency: "TRY",
      lookback: 252,
      horizon: 1,
      lambda: 0.94,
      benchmark: "XU100",
      rf: 4.5,
      varFocusModel: "mc",
      btFocusModel: "mc",
      activeScenario: "gfc2008",
      positions: Engine.PRESETS.bistGlobal.map((p) => ({
        ticker: p.ticker,
        weight: p.weight
      })),
      customStress: {
        eqGlobal: -18,
        eqBist: -22,
        ratesBps: 200,
        fxPct: 15,
        corrStress: 0.85
      }
    };

    let latestSnapshot = null;

    function ccySymbol(ccy) {
      if (ccy === "USD") return "$";
      if (ccy === "EUR") return "€";
      return "₺";
    }

    function fmtMoney(val, compact) {
      const sym = ccySymbol(state.currency);
      const abs = Math.abs(val);
      const sign = val < 0 ? "-" : "";
      if (compact && abs >= 1e6) {
        return `${sign}${sym}${(abs / 1e6).toFixed(2)}M`;
      }
      if (compact && abs >= 1e3) {
        return `${sign}${sym}${Math.round(abs).toLocaleString("en-US")}`;
      }
      return `${sign}${sym}${Math.round(abs).toLocaleString("en-US")}`;
    }

    /* ------------------------------------------------------------------
       1. THEME & LANGUAGE CONTROLLER
       ------------------------------------------------------------------ */
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem("qp-theme", next);
        } catch (_) {}
      });
    }

    function applyStaticTranslations() {
      const dict = window.THETATERMINAL_I18N[state.lang];
      if (!dict) return;
      document.documentElement.lang = state.lang;

      document.querySelectorAll("[data-i18n]").forEach((el) => {
        const k = el.getAttribute("data-i18n");
        if (dict[k] !== undefined) el.textContent = dict[k];
      });

      document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
        const k = el.getAttribute("data-i18n-placeholder");
        if (dict[k] !== undefined) el.setAttribute("placeholder", dict[k]);
      });

      document.querySelectorAll("[data-lang-btn]").forEach((b) => {
        b.classList.toggle("is-active", b.getAttribute("data-lang-btn") === state.lang);
      });

      renderMethodologyContent();
    }

    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-lang-btn");
        if (target && target !== state.lang) {
          state.lang = target;
          try {
            localStorage.setItem("qp-lang", target);
          } catch (_) {}
          applyStaticTranslations();
          recomputeAndRender(true);
        }
      });
    });

    /* ------------------------------------------------------------------
       2. MODULE VIEW NAVIGATION & MOBILE PORTFOLIO DRAWER
       ------------------------------------------------------------------ */
    function switchView(viewId) {
      state.activeView = viewId;
      document.querySelectorAll("[data-view-tab]").forEach((tab) => {
        const active = tab.getAttribute("data-view-tab") === viewId;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.querySelectorAll(".tt-view").forEach((sec) => {
        sec.classList.toggle("is-active", sec.id === `view-${viewId}`);
      });
    }

    document.querySelectorAll("[data-view-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        switchView(tab.getAttribute("data-view-tab"));
      });
    });

    const sidebar = document.getElementById("portfolio-sidebar");
    const mobileBtn = document.getElementById("mobile-sidebar-btn");
    if (mobileBtn && sidebar) {
      mobileBtn.addEventListener("click", () => {
        sidebar.classList.toggle("is-open");
      });
    }

    /* ------------------------------------------------------------------
       3. PORTFOLIO BUILDER (ADD, EDIT WEIGHT, SLIDER, NORMALIZE, PRESETS)
       ------------------------------------------------------------------ */
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-preset");
        if (!Engine.PRESETS[key]) return;
        state.activePreset = key;
        state.positions = Engine.PRESETS[key].map((p) => ({
          ticker: p.ticker,
          weight: p.weight
        }));
        document.querySelectorAll("[data-preset]").forEach((b) => {
          b.classList.toggle("is-active", b.getAttribute("data-preset") === key);
        });
        recomputeAndRender(true);
      });
    });

    function clearActivePresetHighlight() {
      state.activePreset = "custom";
      document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("is-active"));
    }

    function addOrMergePosition(rawTicker, rawWeight) {
      const sym = String(rawTicker || "")
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9.\-]/g, "");
      const w = Math.max(0.5, Math.min(100, Number(rawWeight) || 10));
      if (!sym) return;

      const existing = state.positions.find((p) => p.ticker === sym);
      if (existing) {
        existing.weight = Number((existing.weight + w).toFixed(1));
      } else {
        state.positions.push({ ticker: sym, weight: w });
      }
      clearActivePresetHighlight();
      recomputeAndRender(true);
    }

    const addForm = document.getElementById("add-position-form");
    if (addForm) {
      addForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const tInput = document.getElementById("add-ticker-input");
        const wInput = document.getElementById("add-weight-input");
        addOrMergePosition(tInput.value, wInput.value);
        tInput.value = "";
        tInput.focus();
      });
    }

    document.querySelectorAll("[data-quick-add]").forEach((chip) => {
      chip.addEventListener("click", () => {
        addOrMergePosition(chip.getAttribute("data-quick-add"), 12);
      });
    });

    const btnNormalize = document.getElementById("btn-normalize-weights");
    if (btnNormalize) {
      btnNormalize.addEventListener("click", () => {
        const sum = state.positions.reduce((s, p) => s + Math.max(0, Number(p.weight) || 0), 0);
        if (sum <= 0 || !state.positions.length) return;
        let running = 0;
        state.positions.forEach((p, idx) => {
          if (idx === state.positions.length - 1) {
            p.weight = Number(Math.max(0.1, 100 - running).toFixed(1));
          } else {
            const nw = Number(((p.weight / sum) * 100).toFixed(1));
            p.weight = nw;
            running += nw;
          }
        });
        recomputeAndRender(true);
      });
    }

    const btnEqual = document.getElementById("btn-equal-weights");
    if (btnEqual) {
      btnEqual.addEventListener("click", () => {
        const n = state.positions.length;
        if (!n) return;
        const base = Number((100 / n).toFixed(1));
        let running = 0;
        state.positions.forEach((p, idx) => {
          if (idx === n - 1) {
            p.weight = Number((100 - running).toFixed(1));
          } else {
            p.weight = base;
            running += base;
          }
        });
        clearActivePresetHighlight();
        recomputeAndRender(true);
      });
    }

    // Global Parameter Controls
    const notionalEl = document.getElementById("input-notional");
    const ccyEl = document.getElementById("select-currency");
    const lookbackEl = document.getElementById("param-lookback");
    const horizonEl = document.getElementById("param-horizon");
    const lambdaEl = document.getElementById("param-lambda");
    const benchEl = document.getElementById("param-benchmark");

    if (notionalEl) {
      notionalEl.addEventListener("input", () => {
        state.notional = Math.max(1000, Number(notionalEl.value) || 1000000);
        recomputeAndRender(false);
      });
    }
    if (ccyEl) {
      ccyEl.addEventListener("change", () => {
        state.currency = ccyEl.value;
        recomputeAndRender(false);
      });
    }
    if (lookbackEl) {
      lookbackEl.addEventListener("change", () => {
        state.lookback = Number(lookbackEl.value);
        recomputeAndRender(false);
      });
    }
    if (horizonEl) {
      horizonEl.addEventListener("change", () => {
        state.horizon = Number(horizonEl.value);
        recomputeAndRender(false);
      });
    }
    if (lambdaEl) {
      lambdaEl.addEventListener("change", () => {
        state.lambda = Number(lambdaEl.value);
        recomputeAndRender(false);
      });
    }
    if (benchEl) {
      benchEl.addEventListener("change", () => {
        state.benchmark = benchEl.value;
        recomputeAndRender(false);
      });
    }

    /* ------------------------------------------------------------------
       4. VIEW-SPECIFIC INTERACTIVE CONTROLS (VaR TABS, BACKTEST TABS, STRESS)
       ------------------------------------------------------------------ */
    document.querySelectorAll("[data-var-focus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.varFocusModel = btn.getAttribute("data-var-focus");
        document.querySelectorAll("[data-var-focus]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        if (latestSnapshot) {
          Charts.renderVarDistributionChart(
            document.getElementById("chart-var-density"),
            latestSnapshot,
            state.varFocusModel,
            state.lang
          );
        }
      });
    });

    document.querySelectorAll("[data-bt-model]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.btFocusModel = btn.getAttribute("data-bt-model");
        document.querySelectorAll("[data-bt-model]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        if (latestSnapshot) renderBacktestView(latestSnapshot);
      });
    });

    document.querySelectorAll("[data-scenario]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeScenario = btn.getAttribute("data-scenario");
        document.querySelectorAll("[data-scenario]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        if (latestSnapshot) renderStressView(latestSnapshot);
      });
    });

    function bindStressSlider(id, stateKey, lblId, fmtFn) {
      const el = document.getElementById(id);
      const lbl = document.getElementById(lblId);
      if (!el || !lbl) return;
      el.addEventListener("input", () => {
        const val = Number(el.value);
        state.customStress[stateKey] = val;
        lbl.textContent = fmtFn(val);
        lbl.className = val < 0 ? "qp-down" : val > 0 && stateKey !== "ratesBps" ? "qp-up" : "";
        state.activeScenario = "custom";
        document.querySelectorAll("[data-scenario]").forEach((b) => {
          b.classList.toggle("is-active", b.getAttribute("data-scenario") === "custom");
        });
        recomputeAndRender(false);
      });
    }

    bindStressSlider("slider-eqGlobal", "eqGlobal", "lbl-shock-eqGlobal", (v) => `${v > 0 ? "+" : ""}${v}%`);
    bindStressSlider("slider-eqBist", "eqBist", "lbl-shock-eqBist", (v) => `${v > 0 ? "+" : ""}${v}%`);
    bindStressSlider("slider-rates", "ratesBps", "lbl-shock-rates", (v) => `${v > 0 ? "+" : ""}${v} bps`);
    bindStressSlider("slider-fx", "fxPct", "lbl-shock-fx", (v) => `${v > 0 ? "+" : ""}${v}%`);
    bindStressSlider("slider-corr", "corrStress", "lbl-shock-corr", (v) => v.toFixed(2));

    const btnResetStress = document.getElementById("btn-reset-stress");
    if (btnResetStress) {
      btnResetStress.addEventListener("click", () => {
        state.customStress = { eqGlobal: -18, eqBist: -22, ratesBps: 200, fxPct: 15, corrStress: 0.85 };
        document.getElementById("slider-eqGlobal").value = -18;
        document.getElementById("lbl-shock-eqGlobal").textContent = "-18%";
        document.getElementById("slider-eqBist").value = -22;
        document.getElementById("lbl-shock-eqBist").textContent = "-22%";
        document.getElementById("slider-rates").value = 200;
        document.getElementById("lbl-shock-rates").textContent = "+200 bps";
        document.getElementById("slider-fx").value = 15;
        document.getElementById("lbl-shock-fx").textContent = "+15%";
        document.getElementById("slider-corr").value = 0.85;
        document.getElementById("lbl-shock-corr").textContent = "0.85";
        state.activeScenario = "custom";
        document.querySelectorAll("[data-scenario]").forEach((b) => {
          b.classList.toggle("is-active", b.getAttribute("data-scenario") === "custom");
        });
        recomputeAndRender(false);
      });
    }

    /* ------------------------------------------------------------------
       5. RENDER FUNCTIONS FOR SIDEBAR & ALL 6 TERMINAL VIEWS
       ------------------------------------------------------------------ */
    function renderSidebarPositions(snap) {
      const dict = window.THETATERMINAL_I18N[state.lang];
      const badge = document.getElementById("weight-sum-badge");
      const isExact = Math.abs(snap.rawSum - 100) < 0.15;
      if (badge) {
        badge.className = `tt-weight-status ${isExact ? "is-valid" : "is-warn"}`;
        badge.textContent = isExact
          ? `${snap.rawSum.toFixed(1)}% · ${dict["sb.valid100"]}`
          : `${snap.rawSum.toFixed(1)}% · ${dict["sb.warnSum"]}`;
      }

      const allocBar = document.getElementById("stacked-alloc-bar");
      if (allocBar) {
        allocBar.innerHTML = snap.assets
          .map(
            (a) =>
              `<div class="tt-stacked-seg" style="width:${(a.w * 100).toFixed(2)}%;background:${a.color};" title="${escapeHtml(a.ticker)}: ${(a.w * 100).toFixed(1)}%"></div>`
          )
          .join("");
      }

      const listEl = document.getElementById("positions-list");
      if (listEl) {
        listEl.innerHTML = snap.assets
          .map((a, idx) => {
            const attr = snap.attribution[idx];
            return `
              <div class="tt-pos-card" data-pos-idx="${idx}">
                <div class="tt-pos-top">
                  <div class="tt-pos-id">
                    <span class="tt-pos-dot" style="background:${a.color};"></span>
                    <div>
                      <div class="tt-pos-sym">${escapeHtml(a.ticker)}</div>
                      <div class="tt-pos-mkt">${escapeHtml(a.market)}</div>
                    </div>
                  </div>
                  <div class="tt-pos-controls">
                    <input
                      type="number"
                      class="tt-weight-input"
                      data-weight-idx="${idx}"
                      min="0"
                      max="100"
                      step="0.5"
                      value="${a.rawWeight}"
                      aria-label="${escapeHtml(a.ticker)} Weight %"
                    />
                    <span class="mono" style="font-size:10.5px;color:var(--fg-soft);">%</span>
                    ${
                      snap.assets.length > 1
                        ? `<button type="button" class="tt-remove-btn" data-remove-idx="${idx}" title="Remove">×</button>`
                        : ""
                    }
                  </div>
                </div>
                <div class="tt-pos-slider-row">
                  <input
                    type="range"
                    class="tt-pos-slider"
                    data-slider-idx="${idx}"
                    min="0"
                    max="100"
                    step="0.5"
                    value="${Math.min(100, a.rawWeight)}"
                  />
                </div>
                <div class="tt-pos-meta">
                  <span>Efektif: ${(a.w * 100).toFixed(1)}%</span>
                  <span>cVaR Payı: <strong class="${attr.riskSharePct > a.w * 100 * 1.15 ? "qp-down" : ""}">${attr.riskSharePct.toFixed(1)}%</strong></span>
                </div>
              </div>
            `;
          })
          .join("");

        listEl.querySelectorAll("[data-weight-idx]").forEach((inp) => {
          inp.addEventListener("change", () => {
            const i = Number(inp.getAttribute("data-weight-idx"));
            if (state.positions[i]) {
              state.positions[i].weight = Math.max(0, Number(inp.value) || 0);
              clearActivePresetHighlight();
              recomputeAndRender(true);
            }
          });
        });

        listEl.querySelectorAll("[data-slider-idx]").forEach((sl) => {
          sl.addEventListener("input", () => {
            const i = Number(sl.getAttribute("data-slider-idx"));
            if (state.positions[i]) {
              state.positions[i].weight = Number(sl.value);
              const numInp = listEl.querySelector(`[data-weight-idx="${i}"]`);
              if (numInp) numInp.value = sl.value;
              clearActivePresetHighlight();
              recomputeAndRender(false);
            }
          });
          sl.addEventListener("change", () => recomputeAndRender(true));
        });

        listEl.querySelectorAll("[data-remove-idx]").forEach((rm) => {
          rm.addEventListener("click", () => {
            const i = Number(rm.getAttribute("data-remove-idx"));
            if (state.positions.length > 1) {
              state.positions.splice(i, 1);
              clearActivePresetHighlight();
              recomputeAndRender(true);
            }
          });
        });
      }

      document.getElementById("sb-pos-count").textContent = String(snap.assets.length);
      document.getElementById("sb-enb").textContent = snap.enb.toFixed(2);
      document.getElementById("sb-div-benefit").textContent = `+${snap.divBenefitPct.toFixed(1)}%`;
    }

    function renderBanner(snap) {
      const pills = document.getElementById("active-portfolio-pills");
      if (pills) {
        pills.innerHTML = snap.assets
          .map(
            (a) => `
            <span class="tt-alloc-pill">
              <i style="width:6px;height:6px;border-radius:50%;background:${a.color};display:inline-block;"></i>
              <strong>${escapeHtml(a.ticker)}</strong>
              <span style="color:var(--fg-muted);">${(a.w * 100).toFixed(1)}%</span>
            </span>
          `
          )
          .join("");
      }
      document.getElementById("banner-notional-val").textContent = fmtMoney(snap.notional, false);
      document.getElementById("banner-es-val").textContent = `-${snap.varModels.mc.es975Pct.toFixed(2)}% (${fmtMoney(-snap.varModels.mc.es975Amt, true)})`;
    }

    function renderOverviewView(snap) {
      const tr = state.lang === "tr";
      document.getElementById("kpi-hist-vol").textContent = `${snap.histVolPct.toFixed(2)}%`;
      document.getElementById("kpi-hist-vol-sub").textContent = `${tr ? "Günlük σ" : "Daily σ"}: ${(snap.histVolPct / Math.sqrt(252)).toFixed(2)}%`;

      document.getElementById("kpi-ewma-vol").textContent = `${snap.ewmaVolPct.toFixed(2)}%`;
      document.getElementById("kpi-ewma-regime").textContent = `${tr ? "Rejim Oranı" : "Regime Ratio"}: ${snap.volRegimeRatio.toFixed(2)}x`;
      document.getElementById("vol-regime-badge").textContent = `EWMA λ = ${state.lambda}`;

      document.getElementById("kpi-max-dd").textContent = `${snap.maxDrawdownPct.toFixed(2)}%`;
      document.getElementById("kpi-max-dd-amt").textContent = fmtMoney((snap.maxDrawdownPct / 100) * snap.notional, true);

      document.getElementById("kpi-beta").textContent = snap.portBeta.toFixed(2);
      document.getElementById("kpi-beta-sub").textContent = `vs. ${state.benchmark}`;

      document.getElementById("kpi-sharpe").textContent = snap.sharpe.toFixed(2);
      document.getElementById("kpi-sortino").textContent = snap.sortino.toFixed(2);

      Charts.renderVolatilityChart(
        document.getElementById("chart-volatility"),
        snap.volSeriesHist,
        snap.volSeriesEwma,
        state.lambda,
        state.lang
      );
      Charts.renderDrawdownChart(
        document.getElementById("chart-drawdown"),
        snap.ddSeries,
        snap.maxDrawdownPct,
        state.lang
      );

      // Correlation Matrix Heatmap
      const corrBadge = document.getElementById("corr-div-badge");
      if (corrBadge) {
        corrBadge.textContent = tr
          ? `ÇEŞİTLENDİRME ÇARPANI: ${snap.divRatio.toFixed(2)}x`
          : `DIVERSIFICATION RATIO: ${snap.divRatio.toFixed(2)}x`;
      }

      const corrWrap = document.getElementById("corr-matrix-container");
      if (corrWrap) {
        const heads = snap.assets.map((a) => `<th>${escapeHtml(a.ticker)}</th>`).join("");
        const rows = snap.assets
          .map((rowAsset, i) => {
            const cells = snap.assets
              .map((_, j) => {
                const v = snap.corr[i][j];
                let bg = "transparent";
                let weight = "400";
                if (i === j) {
                  bg = "var(--accent-soft)";
                  weight = "700";
                } else if (v >= 0.55) {
                  bg = "rgba(251, 113, 133, 0.22)";
                  weight = "600";
                } else if (v >= 0.25) {
                  bg = "rgba(56, 189, 248, 0.11)";
                } else if (v < 0) {
                  bg = "rgba(52, 211, 153, 0.16)";
                  weight = "600";
                }
                return `<td class="tt-corr-cell" style="background:${bg};font-weight:${weight};" title="${escapeHtml(rowAsset.ticker)} × ${escapeHtml(snap.assets[j].ticker)}: ρ = ${v.toFixed(2)}">${v.toFixed(2)}</td>`;
              })
              .join("");
            return `<tr><th>${escapeHtml(rowAsset.ticker)}</th>${cells}</tr>`;
          })
          .join("");

        corrWrap.innerHTML = `
          <table class="tt-corr-matrix" aria-label="Portfolio Correlation Matrix">
            <thead><tr><th>ρ (${state.lookback}G)</th>${heads}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        `;
      }

      // Moments & Diagnostics Table
      const momBody = document.getElementById("moments-table-body");
      if (momBody) {
        const rows = [
          [
            tr ? "Çarpıklık (Portfolio Skewness)" : "Portfolio Skewness",
            `<span class="${snap.skewness < -0.2 ? "qp-down" : ""}">${snap.skewness.toFixed(2)}</span>`,
            tr ? "Negatif sol kuyruk asimetrisi" : "Left-tail asymmetry"
          ],
          [
            tr ? "Aşırı Basıklık (Excess Kurtosis)" : "Excess Kurtosis",
            `<span class="qp-warn">+${snap.kurtosis.toFixed(2)}</span>`,
            tr ? "Normal dağılım = 0.00 (Leptokurtik)" : "Gaussian = 0.00 (Fat-tailed)"
          ],
          [
            tr ? "EWMA / Tarihsel Vol Rejimi" : "EWMA / Hist Vol Ratio",
            `${snap.volRegimeRatio.toFixed(2)}x`,
            snap.volRegimeRatio > 1.04
              ? tr ? "Yakın dönem volatilite genişlemesi" : "Short-term vol expansion"
              : tr ? "Sakinleşen volatilite rejimi" : "Calming vol regime"
          ],
          [
            tr ? "Efektif Bağımsız Pozisyon (ENB)" : "Effective Number of Bets",
            `${snap.enb.toFixed(2)} / ${snap.assets.length}`,
            tr ? "Korelasyon-düzeltilmiş çeşitlilik" : "Correlation-adjusted breadth"
          ],
          [
            tr ? "Çeşitlendirme Risk İndirimi" : "Diversification Risk Reduction",
            `<span class="qp-up">-${snap.divBenefitPct.toFixed(1)}%</span>`,
            tr ? "Tekil ağırlıklı vol toplamına kıyasla" : "vs. weighted standalone vol sum"
          ],
          [
            tr ? "Calmar Oranı (Getiri / |Max DD|)" : "Calmar Ratio (Ret / |Max DD|)",
            `${((snap.sharpe * snap.histVolPct) / Math.abs(snap.maxDrawdownPct)).toFixed(2)}`,
            tr ? "Zirve-dip çekilmeye göre verim" : "Drawdown-adjusted efficiency"
          ]
        ];
        momBody.innerHTML = rows
          .map(
            (r) => `
            <tr>
              <td><strong>${r[0]}</strong><div style="font-size:11px;color:var(--fg-soft);">${r[2]}</div></td>
              <td class="num" style="font-size:13.5px;font-weight:600;">${r[1]}</td>
            </tr>
          `
          )
          .join("");
      }
    }

    function renderVarEsView(snap) {
      const tr = state.lang === "tr";
      const { hist, param, mc } = snap.varModels;

      document.getElementById("m-hist-var99").textContent = `-${hist.var99Pct.toFixed(2)}%`;
      document.getElementById("m-hist-var99-amt").textContent = fmtMoney(-hist.var99Amt, false);
      document.getElementById("m-hist-es975").textContent = `-${hist.es975Pct.toFixed(2)}%`;
      document.getElementById("m-hist-es975-amt").textContent = fmtMoney(-hist.es975Amt, false);

      document.getElementById("m-param-var99").textContent = `-${param.var99Pct.toFixed(2)}%`;
      document.getElementById("m-param-var99-amt").textContent = fmtMoney(-param.var99Amt, false);
      document.getElementById("m-param-es975").textContent = `-${param.es975Pct.toFixed(2)}%`;
      document.getElementById("m-param-es975-amt").textContent = fmtMoney(-param.es975Amt, false);

      document.getElementById("m-mc-var99").textContent = `-${mc.var99Pct.toFixed(2)}%`;
      document.getElementById("m-mc-var99-amt").textContent = fmtMoney(-mc.var99Amt, false);
      document.getElementById("m-mc-es975").textContent = `-${mc.es975Pct.toFixed(2)}%`;
      document.getElementById("m-mc-es975-amt").textContent = fmtMoney(-mc.es975Amt, false);

      const tailPremium = ((mc.es975Pct / Math.max(0.01, param.es975Pct) - 1) * 100).toFixed(1);
      const gapBadge = document.getElementById("frtb-tail-gap-callout");
      if (gapBadge) {
        gapBadge.textContent = tr
          ? `KALIN KUYRUK FARKI: MC ES, PARAMETRİK'TEN +%${tailPremium} DAHA YÜKSEK`
          : `FAT-TAIL PREMIUM: MC ES +${tailPremium}% ABOVE GAUSSIAN`;
      }

      Charts.renderVarDistributionChart(
        document.getElementById("chart-var-density"),
        snap,
        state.varFocusModel,
        state.lang
      );

      const thead = document.getElementById("var-table-head");
      const tbody = document.getElementById("var-table-body");
      if (thead && tbody) {
        thead.innerHTML = tr
          ? `<th>RİSK METRİĞİ (${state.horizon}G UFUK)</th><th class="num">TARİHSEL SİM.</th><th class="num">PARAMETRİK (NORMAL)</th><th class="num">MONTE CARLO (10K t)</th><th class="num">MC PARASAL KAYIP</th>`
          : `<th>RISK METRIC (${state.horizon}D HORIZON)</th><th class="num">HISTORICAL SIM.</th><th class="num">PARAMETRIC (GAUSS)</th><th class="num">MONTE CARLO (10K t)</th><th class="num">MC MONETARY LOSS</th>`;

        const rows = [
          [
            tr ? "95% VaR (Standart Masa Eşiği)" : "95% VaR (Desk Threshold)",
            hist.var95Pct,
            param.var95Pct,
            mc.var95Pct,
            (mc.var95Pct / 100) * snap.notional,
            false
          ],
          [
            tr ? "99% VaR (Basel II.5 Standart)" : "99% VaR (Basel II.5 Standard)",
            hist.var99Pct,
            param.var99Pct,
            mc.var99Pct,
            mc.var99Amt,
            true
          ],
          [
            tr ? "97.5% Expected Shortfall (Basel III / FRTB)" : "97.5% Expected Shortfall (Basel III / FRTB)",
            hist.es975Pct,
            param.es975Pct,
            mc.es975Pct,
            mc.es975Amt,
            true
          ],
          [
            tr ? "99% Expected Shortfall (Aşırı Uç Kuyruk)" : "99% Expected Shortfall (Extreme Tail)",
            hist.es99Pct,
            param.es99Pct,
            mc.es99Pct,
            (mc.es99Pct / 100) * snap.notional,
            false
          ]
        ];

        tbody.innerHTML = rows
          .map(
            (r) => `
            <tr style="${r[5] ? "background:var(--bg-selected);" : ""}">
              <td><strong>${r[0]}</strong></td>
              <td class="num">-${r[1].toFixed(2)}%</td>
              <td class="num">-${r[2].toFixed(2)}%</td>
              <td class="num qp-down" style="font-weight:700;">-${r[3].toFixed(2)}%</td>
              <td class="num qp-down" style="font-weight:600;">${fmtMoney(-r[4], false)}</td>
            </tr>
          `
          )
          .join("");
      }
    }

    function renderBacktestView(snap) {
      const tr = state.lang === "tr";
      const key = state.btFocusModel;
      const st = snap.backtest.stats[key];
      const modelLabels = {
        mc: tr ? "Monte Carlo + EWMA" : "Monte Carlo + EWMA",
        hist: tr ? "Tarihsel (250G)" : "Historical (250D)",
        param: tr ? "Parametrik (Sabit Normal)" : "Parametric (Static Normal)"
      };

      // Traffic Light Lamps
      document.getElementById("lamp-green").classList.toggle("is-lit", st.zone === "green");
      document.getElementById("lamp-yellow").classList.toggle("is-lit", st.zone === "yellow");
      document.getElementById("lamp-red").classList.toggle("is-lit", st.zone === "red");

      const zoneBadge = document.getElementById("bt-zone-badge");
      if (zoneBadge) {
        if (st.zone === "green") {
          zoneBadge.className = "tt-badge tt-badge--green";
          zoneBadge.textContent = tr ? "YEŞİL BÖLGE (MODEL GEÇERLİ)" : "GREEN ZONE (VALID)";
        } else if (st.zone === "yellow") {
          zoneBadge.className = "tt-badge tt-badge--yellow";
          zoneBadge.textContent = tr ? "SARI BÖLGE (İZLEME / CEZA)" : "YELLOW ZONE (PENALTY)";
        } else {
          zoneBadge.className = "tt-badge tt-badge--red";
          zoneBadge.textContent = tr ? "KIRMIZI BÖLGE (MODEL RED)" : "RED ZONE (REJECTED)";
        }
      }

      document.getElementById("bt-breach-count").textContent = `${st.breaches} / ${st.T} ${tr ? "Gün" : "Days"}`;
      document.getElementById("bt-obs-rate").textContent = tr
        ? `Gözlenen Aşım: %${st.obsRatePct.toFixed(2)} (Beklenen: %1.00)`
        : `Observed Rate: ${st.obsRatePct.toFixed(2)}% (Expected: 1.00%)`;
      document.getElementById("bt-basel-mult").textContent = tr
        ? `Basel Sermaye Çarpanı: k = ${st.multiplier} (+${st.plusFactor} ek ceza)`
        : `Basel Capital Multiplier: k = ${st.multiplier} (+${st.plusFactor} add-on)`;

      // Kupiec POF
      const kBadge = document.getElementById("bt-kupiec-verdict");
      kBadge.className = `tt-badge ${st.passUc ? "tt-badge--green" : "tt-badge--red"}`;
      kBadge.textContent = st.passUc
        ? tr ? "H₀ KABUL (PASS)" : "PASS (ACCEPT H₀)"
        : tr ? "H₀ RED (FAIL)" : "FAIL (REJECT H₀)";

      document.getElementById("bt-lr-uc").textContent = st.lrUc.toFixed(3);
      const pUcEl = document.getElementById("bt-pval-uc");
      pUcEl.textContent = st.pValUc.toFixed(3);
      pUcEl.className = st.passUc ? "qp-up" : "qp-down";

      document.getElementById("bt-kupiec-note").textContent = st.passUc
        ? tr
          ? `LR_uc (${st.lrUc.toFixed(2)}) < 3.841 olduğundan aşım sayısı %95 güven düzeyinde kalibrasyonla uyumludur.`
          : `LR_uc (${st.lrUc.toFixed(2)}) < 3.841 confirms exception frequency aligns with 99% confidence.`
        : tr
        ? `LR_uc (${st.lrUc.toFixed(2)}) > 3.841! Model uç riski sistematik olarak eksik tahmin etmektedir.`
        : `LR_uc (${st.lrUc.toFixed(2)}) > 3.841! Model systematically underestimates tail losses.`;

      // Christoffersen
      const cPass = st.passInd && st.passCc;
      const cBadge = document.getElementById("bt-christ-verdict");
      cBadge.className = `tt-badge ${cPass ? "tt-badge--green" : "tt-badge--red"}`;
      cBadge.textContent = cPass
        ? tr ? "BAĞIMSIZ (PASS)" : "INDEPENDENT (PASS)"
        : tr ? "KÜMELENME VAR (FAIL)" : "CLUSTERED (FAIL)";

      document.getElementById("bt-lr-ind").textContent = st.lrInd.toFixed(3);
      document.getElementById("bt-pval-ind").textContent = `p = ${st.pValInd.toFixed(3)} · χ²(1)<3.84`;
      document.getElementById("bt-lr-cc").textContent = st.lrCc.toFixed(3);
      document.getElementById("bt-pval-cc").textContent = `p = ${st.pValCc.toFixed(3)} · χ²(2)<5.99`;

      document.getElementById("bt-n00").textContent = String(st.n00);
      document.getElementById("bt-n01").textContent = String(st.n01);
      document.getElementById("bt-n10").textContent = String(st.n10);
      const n11El = document.getElementById("bt-n11");
      n11El.textContent = `${st.n11} (${st.n11 > 0 ? (tr ? "Ardışık!" : "Cluster!") : "OK"})`;
      n11El.className = st.n11 > 0 ? "qp-down" : "qp-up";

      Charts.renderBacktestChart(
        document.getElementById("chart-backtest"),
        snap.backtest.returnsPct,
        snap.backtest.envelopesPct[key],
        st.hits,
        modelLabels[key],
        state.lang
      );

      // Tri-Model Scorecard Table
      const scHead = document.getElementById("bt-scorecard-head");
      const scBody = document.getElementById("bt-scorecard-body");
      if (scHead && scBody) {
        scHead.innerHTML = tr
          ? `<th>MODEL MOTORU</th><th class="num">AŞIM (250G)</th><th class="num">KUPIEC LR_uc</th><th class="num">CHRIST. LR_ind</th><th class="num">BİRLEŞİK LR_cc</th><th class="num">ARD. AŞIM (n₁₁)</th><th class="num">BASEL TRAFİK IŞIĞI</th>`
          : `<th>ENGINE</th><th class="num">BREACHES (250D)</th><th class="num">KUPIEC LR_uc</th><th class="num">CHRIST. LR_ind</th><th class="num">JOINT LR_cc</th><th class="num">CLUSTER (n₁₁)</th><th class="num">BASEL TRAFFIC LIGHT</th>`;

        scBody.innerHTML = ["mc", "hist", "param"]
          .map((mKey) => {
            const s = snap.backtest.stats[mKey];
            const zCls =
              s.zone === "green" ? "tt-badge--green" : s.zone === "yellow" ? "tt-badge--yellow" : "tt-badge--red";
            const zTxt =
              s.zone === "green"
                ? tr ? `YEŞİL (k=${s.multiplier})` : `GREEN (k=${s.multiplier})`
                : s.zone === "yellow"
                ? tr ? `SARI (k=${s.multiplier})` : `YELLOW (k=${s.multiplier})`
                : tr ? `KIRMIZI (k=${s.multiplier})` : `RED (k=${s.multiplier})`;
            return `
              <tr style="${mKey === key ? "background:var(--bg-selected);" : ""}">
                <td><strong>${modelLabels[mKey]}</strong></td>
                <td class="num">${s.breaches} (%${s.obsRatePct.toFixed(1)})</td>
                <td class="num ${s.passUc ? "qp-up" : "qp-down"}">${s.lrUc.toFixed(2)} (p=${s.pValUc.toFixed(2)})</td>
                <td class="num ${s.passInd ? "qp-up" : "qp-down"}">${s.lrInd.toFixed(2)} (p=${s.pValInd.toFixed(2)})</td>
                <td class="num ${s.passCc ? "qp-up" : "qp-down"}">${s.lrCc.toFixed(2)} (p=${s.pValCc.toFixed(2)})</td>
                <td class="num ${s.n11 > 0 ? "qp-down" : "qp-up"}">${s.n11}</td>
                <td class="num"><span class="tt-badge ${zCls}">${zTxt}</span></td>
              </tr>
            `;
          })
          .join("");
      }
    }

    function renderStressView(snap) {
      const tr = state.lang === "tr";
      const titles = {
        gfc2008: tr ? "2008 Küresel Finans Krizi (Lehman Çöküşü)" : "2008 Global Financial Crisis (Lehman Collapse)",
        covid2020: tr ? "Mart 2020 COVID-19 Likidite Şoku" : "March 2020 COVID-19 Liquidity Shock",
        rates2022: tr ? "2022 Küresel Faiz & Enflasyon Şoku" : "2022 Global Rate & Duration Shock",
        custom: tr ? "Özel Kullanıcı Makro & Faktör Senaryosu" : "Custom User Macro & Factor Scenario"
      };

      document.getElementById("st-label-2008").textContent = tr ? "2008 Küresel Finans Krizi" : "2008 Financial Crisis";
      document.getElementById("st-label-2020").textContent = tr ? "Mart 2020 COVID-19 Şoku" : "March 2020 COVID Crash";
      document.getElementById("st-label-2022").textContent = tr ? "2022 Küresel Faiz Şoku" : "2022 Rate Hike Shock";
      document.getElementById("st-label-custom").textContent = tr ? "Özel Stres Senaryosu" : "Custom User Scenario";

      ["gfc2008", "covid2020", "rates2022", "custom"].forEach((k, idx) => {
        const ids = ["st-val-2008", "st-val-2020", "st-val-2022", "st-val-custom"];
        const el = document.getElementById(ids[idx]);
        const v = snap.stress[k].totalPct;
        if (el) {
          el.textContent = `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;
          el.className = `tt-scenario-impact ${v < 0 ? "qp-down" : "qp-up"}`;
        }
      });

      const active = snap.stress[state.activeScenario] || snap.stress.gfc2008;
      document.getElementById("active-stress-summary").textContent = titles[state.activeScenario];
      document.getElementById("active-stress-badge").textContent = state.activeScenario.toUpperCase();

      const kpiPct = document.getElementById("st-kpi-pct");
      kpiPct.textContent = `${active.totalPct >= 0 ? "+" : ""}${active.totalPct.toFixed(2)}%`;
      kpiPct.className = active.totalPct < 0 ? "qp-down" : "qp-up";

      const kpiAmt = document.getElementById("st-kpi-amt");
      kpiAmt.textContent = fmtMoney(active.totalAmt, true);
      kpiAmt.className = active.totalAmt < 0 ? "qp-down" : "qp-up";

      document.getElementById("st-kpi-es").textContent = `-${active.stressedEs975Pct.toFixed(2)}%`;
      document.getElementById("st-kpi-vol").textContent = `${active.stressedVolPct.toFixed(1)}%`;

      const stHead = document.getElementById("stress-table-head");
      const stBody = document.getElementById("stress-table-body");
      if (stHead && stBody) {
        stHead.innerHTML = tr
          ? `<th>POZİSYON</th><th class="num">AĞIRLIK</th><th class="num">VARLIK ŞOKU</th><th class="num">PORTFÖY ETKİSİ</th><th class="num">PARASAL P&amp;L</th>`
          : `<th>POSITION</th><th class="num">WEIGHT</th><th class="num">ASSET SHOCK</th><th class="num">PORTFOLIO IMPACT</th><th class="num">MONETARY P&amp;L</th>`;

        stBody.innerHTML = active.rows
          .map(
            (r) => `
            <tr>
              <td>
                <span style="display:inline-flex;align-items:center;gap:6px;">
                  <i style="width:7px;height:7px;border-radius:2px;background:${r.color};"></i>
                  <strong class="mono">${escapeHtml(r.ticker)}</strong>
                </span>
              </td>
              <td class="num">${r.weightPct.toFixed(1)}%</td>
              <td class="num ${r.assetShockPct < 0 ? "qp-down" : "qp-up"}">${r.assetShockPct >= 0 ? "+" : ""}${r.assetShockPct.toFixed(1)}%</td>
              <td class="num ${r.contribPct < 0 ? "qp-down" : "qp-up"}" style="font-weight:700;">${r.contribPct >= 0 ? "+" : ""}${r.contribPct.toFixed(2)}%</td>
              <td class="num ${r.contribAmt < 0 ? "qp-down" : "qp-up"}">${fmtMoney(r.contribAmt, false)}</td>
            </tr>
          `
          )
          .join("");
      }
    }

    function renderAttributionView(snap) {
      const tr = state.lang === "tr";
      const top = snap.topContributor;

      document.getElementById("rc-headline-text").textContent = tr
        ? `Portföy riskinin %${top.riskSharePct.toFixed(1)}'i ${top.ticker} pozisyonundan geliyor.`
        : `${top.riskSharePct.toFixed(1)}% of total portfolio risk originates from ${top.ticker}.`;

      document.getElementById("rc-sub-text").textContent = tr
        ? `${top.ticker} portföy sermayesinin %${top.weightPct.toFixed(1)}'ini oluştururken kovaryans yapısı nedeniyle ${top.concentrationRatio.toFixed(2)}x yoğunlaşma çarpanı ile toplam %99 VaR'ın (${fmtMoney(-snap.varModels.mc.var99Amt, false)}) ${fmtMoney(-top.compVarAmt, false)}'lık kısmını tek başına üretiyor.`
        : `While ${top.ticker} holds ${top.weightPct.toFixed(1)}% of capital, its covariance beta creates a ${top.concentrationRatio.toFixed(2)}x concentration multiplier (${fmtMoney(-top.compVarAmt, false)} of ${fmtMoney(-snap.varModels.mc.var99Amt, false)} total 99% VaR).`;

      const undivSum = snap.attribution.reduce((s, r) => s + (r.weightPct / 100) * r.standaloneVarPct, 0);
      document.getElementById("rc-undiv-var").textContent = `-${undivSum.toFixed(2)}%`;
      document.getElementById("rc-div-var").textContent = `-${snap.varModels.mc.var99Pct.toFixed(2)}%`;

      Charts.renderAttributionBars(document.getElementById("chart-attribution-bars"), snap.attribution, state.lang);

      const rcHead = document.getElementById("rc-table-head");
      const rcBody = document.getElementById("rc-table-body");
      if (rcHead && rcBody) {
        rcHead.innerHTML = tr
          ? `<th>TICKER</th><th class="num">AĞIRLIK</th><th class="num">% RİSK PAYI</th><th class="num">COMP. VaR</th><th class="num">PARASAL cVaR</th><th class="num">MARGINAL VaR</th><th class="num">INCREM. VaR</th>`
          : `<th>TICKER</th><th class="num">WEIGHT</th><th class="num">% RISK SHARE</th><th class="num">COMP. VaR</th><th class="num">MONETARY cVaR</th><th class="num">MARGINAL VaR</th><th class="num">INCREM. VaR</th>`;

        rcBody.innerHTML = snap.attribution
          .slice()
          .sort((a, b) => b.riskSharePct - a.riskSharePct)
          .map(
            (r) => `
            <tr>
              <td><strong class="mono">${escapeHtml(r.ticker)}</strong></td>
              <td class="num">${r.weightPct.toFixed(1)}%</td>
              <td class="num ${r.riskSharePct > r.weightPct * 1.12 ? "qp-down" : "qp-up"}" style="font-weight:700;">${r.riskSharePct.toFixed(1)}%</td>
              <td class="num">-${r.compVarPct.toFixed(2)}%</td>
              <td class="num">${fmtMoney(-r.compVarAmt, false)}</td>
              <td class="num">-${r.marginalVarPct.toFixed(2)}%</td>
              <td class="num">-${r.incVarPct.toFixed(2)}%</td>
            </tr>
          `
          )
          .join("");
      }
    }

    /* ------------------------------------------------------------------
       6. VIEW 06: METHODOLOGY, FORMULAS, ASSUMPTIONS, BREAKDOWNS & DATA
       ------------------------------------------------------------------ */
    function renderMethodologyContent() {
      const tr = state.lang === "tr";

      const formulas = [
        {
          tag: tr ? "PORTFÖY VARYANSI & TARİHSEL VOLATİLİTE" : "PORTFOLIO VARIANCE & HISTORICAL VOL",
          body: "R_p,t = Σ w_i · r_i,t   |   σ_p² = wᵀ · Σ · w   |   σ_ann = σ_daily · √252"
        },
        {
          tag: tr ? "EWMA DİNAMİK VOLATİLİTE (RISKMETRICS)" : "EWMA DYNAMIC VOLATILITY (RISKMETRICS)",
          body: "σ²_t = λ · σ²_{t-1} + (1 - λ) · r²_{t-1}   (Standart günlük λ = 0.94)"
        },
        {
          tag: tr ? "PARAMETRİK %99 VaR & FRTB %97,5 EXPECTED SHORTFALL" : "PARAMETRIC 99% VaR & FRTB 97.5% ES",
          body: "VaR_0.99 = -(μ_p - 2.3263 · σ_p)√h   |   ES_0.975 = -μ_p·h + σ_p√h · [φ(z_0.975) / 0.025]"
        },
        {
          tag: tr ? "CHOLESKY MONTE CARLO & KALIN KUYRUK ES" : "CHOLESKY MONTE CARLO & FAT-TAIL ES",
          body: "Σ = L · Lᵀ ,  r^(k) = μ + L · ε^(k)  (ε ~ Student-t_ν)  |  ES_α = -E[ R_p | R_p ≤ -VaR_α ]"
        },
        {
          tag: tr ? "EULER RİSK KATKISI (COMPONENT VaR)" : "EULER RISK ATTRIBUTION (COMPONENT VaR)",
          body: "mVaR_i = ∂VaR_p / ∂w_i = (Σ w)_i / σ_p · z_α   |   cVaR_i = w_i · mVaR_i   (Σ cVaR_i = VaR_p)"
        },
        {
          tag: tr ? "KUPIEC POF & CHRISTOFFERSEN BACKTESTING" : "KUPIEC POF & CHRISTOFFERSEN BACKTESTING",
          body: "LR_uc = -2 ln[(1-p)^(T-x) p^x / ((1-p̂)^(T-x) p̂^x)] ~ χ²(1)  |  LR_cc = LR_uc + LR_ind ~ χ²(2)"
        }
      ];

      const fEl = document.getElementById("methodology-formulas");
      if (fEl) {
        fEl.innerHTML = formulas
          .map(
            (f) => `
            <div class="tt-formula-box">
              <span class="tt-formula-tag">${f.tag}</span>
              <div>${f.body}</div>
            </div>
          `
          )
          .join("");
      }

      const assumptions = tr
        ? [
            "<strong>1. Doğrusal Portföy Toplamsallığı:</strong> Portföy getirisi bileşen getirilerinin ağırlıklı toplamıdır (opsiyon/türev gama dışbükeyliği içermeyen spot pozisyonlar için tam geçerlidir).",
            "<strong>2. Parametrik Normallik vs. Eliptik Dağılım:</strong> Varyans-kovaryans VaR getirilerin çok değişkenli Normal dağıldığını varsayar; Monte Carlo motoru bunu serbestlik derecesi ν=5 olan kalın kuyruklu Student-t ile gevşetir.",
            "<strong>3. Zaman Ölçekleme (√T Kuralı):</strong> 1 günlük riskten 10 günlük FRTB ufkuna geçişte √10 ölçeklemesi getirilerin bağımsız ve özdeş dağıldığını (i.i.d.) ve otokorelasyon içermediğini varsayar.",
            "<strong>4. Sürtünmesiz Likidite (Mid-Price):</strong> Standart VaR pozisyonların piyasa fiyatını bozmadan (slippage olmadan) likide edilebileceğini varsayar."
          ]
        : [
            "<strong>1. Linear Portfolio Aggregation:</strong> Portfolio returns equal the weighted sum of constituent returns (exact for delta-one equities/funds; excludes non-linear option gamma).",
            "<strong>2. Gaussian vs. Elliptical Tails:</strong> Parametric VaR assumes multivariate normality; the Monte Carlo engine relaxes this via fat-tailed multivariate Student-t (ν=5) innovations.",
            "<strong>3. Square-Root-of-Time (√T) Scaling:</strong> Scaling 1D risk to 10D FRTB assumes zero serial autocorrelation and i.i.d. variance innovations.",
            "<strong>4. Frictionless Mid-Price Liquidity:</strong> Standard VaR measures mark-to-market loss without endogenous market-impact slippage."
          ];

      document.getElementById("methodology-assumptions").innerHTML = assumptions
        .map((a) => `<div style="padding:8px 10px;border-left:2px solid var(--accent-blue);background:var(--bg-panel);border-radius:0 6px 6px 0;">${a}</div>`)
        .join("");

      const datasources = tr
        ? [
            "<strong>Fiyat & Temettü Düzeltmesi:</strong> BIST Pay Piyasası, XETRA, NYSE/NASDAQ düzeltilmiş kapanış (split & temettü arındırılmış log-getiri) ve TEFAS günlük fon birim pay değerleri.",
            "<strong>Asenkron Borsa Kapanış Senkronizasyonu:</strong> BIST (18:10 TSI), XETRA (17:30 CET) ve ABD (16:00 EST) kapanış saatleri farklı olduğundan çapraz korelasyonlarda sahte düşük korelasyonu önlemek için 2-günlük kayan örtüşmeli / kur-düzeltilmiş (USD-ADJ) seriler kullanılır.",
            "<strong>Kur & Faiz Eğrileri:</strong> TCMB gösterge kurları, ECB ve FRED (SOFR / 10Y Treasury) risksiz faiz serileri.",
            "<strong>Backend Motor Mimarisi:</strong> `api.thetapane.com` üzerinde Python FastAPI + NumPy/SciPy/ARCH vektörel hesaplama katmanı."
          ]
        : [
            "<strong>Corporate-Action Adjusted Series:</strong> Total-return adjusted daily closes across BIST, XETRA, NYSE/NASDAQ equities, and TEFAS fund NAV registries.",
            "<strong>Asynchronous Exchange Clock Alignment:</strong> Because BIST (18:10 TRT), XETRA (17:30 CET), and NYSE (16:00 EST) close asynchronously, cross-market correlations apply overlapping synchronized / USD-adjusted return windows.",
            "<strong>FX & Yield Curves:</strong> CBRT (TCMB), ECB, and FRED benchmark rates for multi-currency conversion and Sharpe excess returns.",
            "<strong>Backend Engine Target:</strong> Python FastAPI + vectorized NumPy/SciPy/ARCH quantitative service at `api.thetapane.com`."
          ];

      document.getElementById("methodology-datasources").innerHTML = datasources
        .map((d) => `<div style="padding:8px 10px;border-left:2px solid var(--up);background:var(--bg-panel);border-radius:0 6px 6px 0;">${d}</div>`)
        .join("");

      const failures = tr
        ? [
            {
              title: "1. Korelasyonların Krizde 1'e Yakınsaması (Correlation Breakdown)",
              desc: "Sakin piyasada 0.25 korelasyonla çeşitlendirme sağlayan hisseler panik satışlarında (2008, Mart 2020) aynı anda likiditeye çevrildiği için korelasyon 0.85–0.95 bandına sıçrar; normal dönem kovaryans matrisi (Σ) çeşitlendirme kalkanını abartır."
            },
            {
              title: "2. BIST Taban/Tavan (±%10) Marşı & Yapay Düşük Volatilite",
              desc: "BIST'te günlük ±%10 fiyat marjı devre kesicisi, gerçek ekonomik şoku birkaç güne yayarak gözlenen günlük volatiliteyi yapay biçimde bastırır ve seride pozitif otokorelasyon yaratır. Likidite kilitlendiğinde pozisyondan çıkılamaz."
            },
            {
              title: "3. Sabit Pencere 'Hayalet Etkisi' (Ghost Effect)",
              desc: "250 günlük Tarihsel VaR'da büyük bir kriz günü 251. günde pencereden çıktığı anda, piyasa riski hiç değişmemiş olsa bile VaR bir gecede sert düşer. EWMA (λ=0.94) üstel sönümlemeyle bu uçurumu yumuşatır."
            },
            {
              title: "4. VaR'ın Alt-Toplamsallık İhlali & Kuyruk Körlüğü",
              desc: "VaR yalnızca '%99 eşiğindeki en iyi kötü durumu' söyler; o eşik geçildiğinde kaybın -%3 mü yoksa -%18 mi olacağını görmez. FRTB'nin %97,5 Expected Shortfall'a geçmesinin ana nedeni bu kuyruk körlüğüdür."
            },
            {
              title: "5. Yapısal Rejim Kırılmaları (Para Politikası Dönüşleri)",
              desc: "Merkez bankası faiz rejimi veya enflasyon dinamikleri sert değiştiğinde son 2 yılın tarihsel dağılımı gelecek 10 günün dağılımını temsil etmez; geriye bakan her model rejim geçişinde gecikir."
            },
            {
              title: "6. İçsel Likidite ve Kaldıraç Sarmalı (Endogenous Risk)",
              desc: "Büyük kurumsal masaların aynı anda VaR limitine takılıp pozisyon azaltması satışı besleyen geri besleme döngüsü yaratır; model dışsal fiyat varsaydığı için kendi tetiklediği likidite çöküşünü ölçemez."
            }
          ]
        : [
            {
              title: "1. Crisis Correlation Convergence (ρ → 1 Breakdown)",
              desc: "Assets displaying 0.25 correlation in calm regimes spike toward 0.85–0.95 during dash-for-cash liquidations (2008, Mar 2020), causing peacetime covariance matrices (Σ) to overstate diversification."
            },
            {
              title: "2. Daily Price Limits (BIST ±10% Circuit Breakers) & Masked Vol",
              desc: "Exchange price limits truncate observable daily returns across consecutive limit-down sessions, artificially depressing sample variance while inducing severe serial autocorrelation and zero exit liquidity."
            },
            {
              title: "3. Rolling Window 'Ghost Effect'",
              desc: "In a 250-day Historical VaR window, VaR abruptly collapses on Day 251 when a major shock drops out of the lookback sample. EWMA (λ=0.94) mitigates step-function cliffs via exponential decay."
            },
            {
              title: "4. VaR Tail Blindness & Lack of Sub-Additivity",
              desc: "VaR asks 'how bad is the 99th percentile cutoff?' while ignoring catastrophic severity beyond the cutoff. FRTB mandates 97.5% Expected Shortfall specifically to integrate the entire left tail."
            },
            {
              title: "5. Structural Macro & Policy Regime Shifts",
              desc: "Abrupt monetary policy pivots render 2-year backward-looking empirical distributions unrepresentative of forward risk dynamics."
            },
            {
              title: "6. Endogenous Liquidity & De-leveraging Spirals",
              desc: "Simultaneous VaR-triggered institutional deleveraging depresses prices further, violating exogenous price-taking assumptions."
            }
          ];

      document.getElementById("methodology-failures").innerHTML = failures
        .map(
          (f) => `
          <article class="tt-failure-card">
            <h4><span class="qp-down">▲</span> ${f.title}</h4>
            <p>${f.desc}</p>
          </article>
        `
        )
        .join("");
    }

    /* ------------------------------------------------------------------
       7. COMMAND PALETTE (⌘K / Ctrl+K) & FASTAPI CONTRACT MODAL
       ------------------------------------------------------------------ */
    const cmdModal = document.getElementById("cmd-modal");
    const cmdInput = document.getElementById("cmd-search-input");
    const cmdList = document.getElementById("cmd-results-list");
    const apiModal = document.getElementById("api-modal");

    const COMMANDS = [
      { labelTr: "01 · Volatilite, Drawdown & Korelasyon Matrisi", labelEn: "01 · Volatility, Drawdown & Correlation Matrix", tag: "VIEW", run: () => switchView("overview") },
      { labelTr: "02 · VaR & FRTB %97,5 Expected Shortfall (3 Motor Yan Yana)", labelEn: "02 · VaR & FRTB 97.5% Expected Shortfall", tag: "VIEW", run: () => switchView("vares") },
      { labelTr: "03 · Backtesting: Kupiec, Christoffersen & Basel Trafik Işığı", labelEn: "03 · Backtesting: Kupiec, Christoffersen & Basel Traffic Light", tag: "VIEW", run: () => switchView("backtest") },
      { labelTr: "04 · Stres Testi: 2008, Mart 2020, 2022 Faiz & Özel Senaryo", labelEn: "04 · Stress Testing: 2008, Mar 2020, 2022 Rate & Custom", tag: "VIEW", run: () => switchView("stress") },
      { labelTr: "05 · Risk Katkısı (Component VaR / Euler Ayrıştırması)", labelEn: "05 · Risk Contribution (Component VaR)", tag: "VIEW", run: () => switchView("attribution") },
      { labelTr: "06 · Metodoloji: Formüller, Varsayımlar & Modelin Patladığı Yerler", labelEn: "06 · Methodology: Formulas, Assumptions & Failure Modes", tag: "VIEW", run: () => switchView("methodology") },
      { labelTr: "Şablon Yükle: BIST & Küresel Çekirdek Portföy", labelEn: "Load Preset: BIST & Global Core Portfolio", tag: "PRESET", run: () => document.querySelector('[data-preset="bistGlobal"]').click() },
      { labelTr: "Şablon Yükle: BIST 30 Endüstri & Banka", labelEn: "Load Preset: BIST 30 Industrials & Banks", tag: "PRESET", run: () => document.querySelector('[data-preset="bist30"]').click() },
      { labelTr: "Portföy Ağırlıklarını %100'e Tamamla (Normalize)", labelEn: "Normalize Portfolio Weights to 100%", tag: "ACTION", run: () => btnNormalize.click() },
      { labelTr: "FastAPI Backend JSON Sözleşmesini Görüntüle", labelEn: "Inspect FastAPI Backend JSON Contract", tag: "API", run: () => openApiModal() },
      { labelTr: "Tema Değiştir (Karanlık / Aydınlık Mod)", labelEn: "Toggle Theme (Dark / Light Mode)", tag: "THEME", run: () => themeBtn.click() }
    ];

    function renderCmdList(query) {
      const q = String(query || "").trim().toLowerCase();
      const tr = state.lang === "tr";
      const filtered = COMMANDS.filter((c) => {
        const text = (tr ? c.labelTr : c.labelEn).toLowerCase();
        return !q || text.includes(q) || c.tag.toLowerCase().includes(q);
      });

      let html = filtered
        .map(
          (c, i) => `
          <button type="button" class="tt-cmd-item" data-cmd-idx="${COMMANDS.indexOf(c)}">
            <span>${tr ? c.labelTr : c.labelEn}</span>
            <span class="tt-kbd">${c.tag}</span>
          </button>
        `
        )
        .join("");

      if (q && /^[a-z0-9.\-]{2,12}$/i.test(q)) {
        const up = q.toUpperCase();
        html =
          `<button type="button" class="tt-cmd-item" data-cmd-add="${escapeHtml(up)}">
            <span><strong>+${escapeHtml(up)}</strong> ${tr ? "varlığını %10 ağırlıkla portföye ekle" : "add to portfolio with 10% weight"}</span>
            <span class="tt-kbd">ADD TICKER</span>
          </button>` + html;
      }

      cmdList.innerHTML = html;

      cmdList.querySelectorAll("[data-cmd-idx]").forEach((b) => {
        b.addEventListener("click", () => {
          const cmd = COMMANDS[Number(b.getAttribute("data-cmd-idx"))];
          cmdModal.classList.remove("is-open");
          if (cmd) cmd.run();
        });
      });

      cmdList.querySelectorAll("[data-cmd-add]").forEach((b) => {
        b.addEventListener("click", () => {
          addOrMergePosition(b.getAttribute("data-cmd-add"), 10);
          cmdModal.classList.remove("is-open");
        });
      });
    }

    function openCmdModal() {
      cmdModal.classList.add("is-open");
      cmdInput.value = "";
      renderCmdList("");
      setTimeout(() => cmdInput.focus(), 20);
    }

    function openApiModal() {
      if (latestSnapshot) {
        document.getElementById("api-json-pre").textContent = JSON.stringify(
          latestSnapshot.apiContract,
          null,
          2
        );
      }
      apiModal.classList.add("is-open");
    }

    document.getElementById("cmd-palette-btn").addEventListener("click", openCmdModal);
    document.getElementById("cmd-close-btn").addEventListener("click", () => cmdModal.classList.remove("is-open"));
    cmdInput.addEventListener("input", () => renderCmdList(cmdInput.value));

    document.getElementById("api-contract-btn").addEventListener("click", openApiModal);
    document.getElementById("api-close-btn").addEventListener("click", () => apiModal.classList.remove("is-open"));

    const copyApiBtn = document.getElementById("btn-copy-api-json");
    if (copyApiBtn) {
      copyApiBtn.addEventListener("click", () => {
        const txt = document.getElementById("api-json-pre").textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => {
            const orig = copyApiBtn.textContent;
            copyApiBtn.textContent = state.lang === "tr" ? "Kopyalandı ✓" : "Copied ✓";
            setTimeout(() => {
              copyApiBtn.textContent = orig;
            }, 1500);
          });
        }
      });
    }

    [cmdModal, apiModal].forEach((m) => {
      m.addEventListener("click", (e) => {
        if (e.target === m) m.classList.remove("is-open");
      });
    });

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCmdModal();
      } else if (e.key === "Escape") {
        cmdModal.classList.remove("is-open");
        apiModal.classList.remove("is-open");
      }
    });

    /* ------------------------------------------------------------------
       8. MASTER RECOMPUTE & RENDER PIPELINE
       ------------------------------------------------------------------ */
    function recomputeAndRender(rebuildSidebarList) {
      latestSnapshot = Engine.computePortfolioSnapshot(state);
      if (rebuildSidebarList) {
        renderSidebarPositions(latestSnapshot);
      } else {
        // Still refresh sidebar header badge, stacked bar, and footer without stealing slider focus
        const dict = window.THETATERMINAL_I18N[state.lang];
        const badge = document.getElementById("weight-sum-badge");
        const isExact = Math.abs(latestSnapshot.rawSum - 100) < 0.15;
        if (badge) {
          badge.className = `tt-weight-status ${isExact ? "is-valid" : "is-warn"}`;
          badge.textContent = isExact
            ? `${latestSnapshot.rawSum.toFixed(1)}% · ${dict["sb.valid100"]}`
            : `${latestSnapshot.rawSum.toFixed(1)}% · ${dict["sb.warnSum"]}`;
        }
        document.getElementById("sb-enb").textContent = latestSnapshot.enb.toFixed(2);
        document.getElementById("sb-div-benefit").textContent = `+${latestSnapshot.divBenefitPct.toFixed(1)}%`;
      }

      renderBanner(latestSnapshot);
      renderOverviewView(latestSnapshot);
      renderVarEsView(latestSnapshot);
      renderBacktestView(latestSnapshot);
      renderStressView(latestSnapshot);
      renderAttributionView(latestSnapshot);
    }

    // Boot
    applyStaticTranslations();
    recomputeAndRender(true);
  });
})();
