/**
 * ThetaPane Terminal Main Application Orchestrator (`terminal.thetapane.com`)
 * - Always boots in English (`en`) by default for international visitors; live TR/EN toggle in topbar.
 * - High-density 32px position table (Symbol | Exch | Wt % | cVaR | Delete) & single preset dropdown.
 * - Neutral Obsidian Hairline Grid, flush KPI strip, monochrome/two-tone correlation matrix, tooltip copy.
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

  function shortExchange(marketStr) {
    const raw = String(marketStr || "").split("·")[0].trim();
    if (raw.startsWith("BIST")) return "BIST";
    return raw || "EQ";
  }

  document.addEventListener("DOMContentLoaded", () => {
    const Engine = window.ThetaTerminalEngine;
    const Charts = window.ThetaTerminalCharts;

    // Always boot in English ("en") on initial open; user can switch to "tr" from topbar anytime.
    const state = {
      lang: "en",
      activeView: "overview",
      activePreset: "bistGlobal",
      notional: 10000000,
      currency: "USD",
      lookback: 252,
      horizon: 1,
      lambda: 0.94,
      benchmark: "SPX",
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
      if (Math.abs(val) < 0.5) return `${sym}0`;
      const abs = Math.abs(val);
      const sign = val < 0 ? "-" : "";
      if (compact && abs >= 1e6) {
        return `${sign}${sym}${(abs / 1e6).toFixed(2)}M`;
      }
      if (compact && abs >= 1e3) {
        return `${sign}${sym}${Math.round(abs / 1e3).toLocaleString("en-US")}K`;
      }
      return `${sign}${sym}${Math.round(abs).toLocaleString("en-US")}`;
    }

    // Formats a VaR loss contribution (positive lossVal => "-1.24%", negative lossVal => "+0.04%" hedge, ~0 => "0.00%", never "--0.00%")
    function fmtVarLossPct(lossVal) {
      const v = -Number(lossVal || 0);
      if (Math.abs(v) < 0.005) return { text: "0.00%", cls: "" };
      if (v > 0) return { text: `+${v.toFixed(2)}%`, cls: "qp-up" };
      return { text: `${v.toFixed(2)}%`, cls: "" };
    }

    function fmtVarLossMoney(lossAmt, compact) {
      const v = -Number(lossAmt || 0);
      if (Math.abs(v) < 0.5) return { text: `${ccySymbol(state.currency)}0`, cls: "" };
      if (v > 0) return { text: `+${fmtMoney(v, compact)}`, cls: "qp-up" };
      return { text: fmtMoney(v, compact), cls: "" };
    }

    /* ------------------------------------------------------------------
       1. THEME & LANGUAGE CONTROLLER (DEFAULT ENGLISH ON EVERY OPEN)
       ------------------------------------------------------------------ */
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem("qp-theme", next);
        } catch (_) {}
        if (latestSnapshot) {
          renderOverviewView(latestSnapshot);
          if (Charts && typeof Charts.refreshAllVisibleCharts === "function") {
            Charts.refreshAllVisibleCharts();
          }
        }
      });
    }

    function applyStaticTranslations() {
      const dict = window.THETATERMINAL_I18N[state.lang];
      if (!dict) return;
      const tr = state.lang === "tr";
      document.documentElement.lang = state.lang;

      document.querySelectorAll("[data-i18n]").forEach((el) => {
        const k = el.getAttribute("data-i18n");
        if (dict[k] !== undefined) el.textContent = dict[k];
      });

      document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
        const k = el.getAttribute("data-i18n-placeholder");
        if (dict[k] !== undefined) el.setAttribute("placeholder", dict[k]);
      });

      document.querySelectorAll("[data-i18n-tip]").forEach((el) => {
        const k = el.getAttribute("data-i18n-tip");
        if (dict[k] !== undefined) {
          el.setAttribute("data-tip", dict[k]);
          el.setAttribute("aria-label", dict[k]);
        }
      });

      // Localize parameter select option labels cleanly
      const lookbackSel = document.getElementById("param-lookback");
      if (lookbackSel && lookbackSel.options.length >= 3) {
        lookbackSel.options[0].textContent = tr ? "252G (1Y)" : "252D (1Y)";
        lookbackSel.options[1].textContent = tr ? "500G (2Y)" : "500D (2Y)";
        lookbackSel.options[2].textContent = tr ? "1000G (4Y)" : "1000D (4Y)";
      }
      const horizonSel = document.getElementById("param-horizon");
      if (horizonSel && horizonSel.options.length >= 2) {
        horizonSel.options[0].textContent = tr ? "1G" : "1D";
        horizonSel.options[1].textContent = tr ? "10G (FRTB)" : "10D (FRTB)";
      }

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
          applyStaticTranslations();
          recomputeAndRender(true);
        }
      });
    });

    /* ------------------------------------------------------------------
       2. UNDERLINE MODULE TABS & MOBILE SIDEBAR DRAWER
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
      requestAnimationFrame(() => {
        if (Charts && typeof Charts.refreshAllVisibleCharts === "function") {
          Charts.refreshAllVisibleCharts();
        }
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
       3. PORTFOLIO DESK (PRESET SELECT, HIGH-DENSITY TABLE, NORMALIZE)
       ------------------------------------------------------------------ */
    const presetSelect = document.getElementById("select-preset");

    function loadPreset(key) {
      if (!Engine.PRESETS[key]) return;
      state.activePreset = key;
      state.positions = Engine.PRESETS[key].map((p) => ({
        ticker: p.ticker,
        weight: p.weight
      }));
      if (presetSelect) {
        const customOpt = presetSelect.querySelector('option[value="custom"]');
        if (customOpt) customOpt.hidden = true;
        presetSelect.value = key;
      }
      recomputeAndRender(true);
    }

    if (presetSelect) {
      presetSelect.addEventListener("change", () => {
        loadPreset(presetSelect.value);
      });
    }

    function markPresetCustom() {
      state.activePreset = "custom";
      if (presetSelect) {
        const customOpt = presetSelect.querySelector('option[value="custom"]');
        if (customOpt) customOpt.hidden = false;
        presetSelect.value = "custom";
      }
    }

    function addOrMergePosition(rawTicker, rawWeight) {
      const sym = String(rawTicker || "")
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9.\-^=]/g, "");
      const w = Math.max(0.5, Math.min(100, Number(rawWeight) || 10));
      if (!sym) return;

      const existing = state.positions.find((p) => p.ticker === sym);
      if (existing) {
        existing.weight = Number((existing.weight + w).toFixed(1));
      } else {
        state.positions.push({ ticker: sym, weight: w });
      }
      markPresetCustom();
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
        tInput.dispatchEvent(new Event("input"));
        tInput.focus();
      });
    }

    // Custom Obsidian Live Ticker Autocomplete Dropdown ("SYM · Name · EXCH")
    const tickerInputEl = document.getElementById("add-ticker-input");
    const tickerDropdownEl = document.getElementById("ticker-dropdown");
    if (tickerInputEl && tickerDropdownEl) {
      const DEFAULT_TICKER_ITEMS = [
        { symbol: "NVDA", name: "NVIDIA Corp", exchange: "NASDAQ" },
        { symbol: "AAPL", name: "Apple Inc", exchange: "NASDAQ" },
        { symbol: "MSFT", name: "Microsoft Corp", exchange: "NASDAQ" },
        { symbol: "SPY", name: "S&P 500 ETF", exchange: "NYSE" },
        { symbol: "TLT", name: "20+ Yr US Treasury", exchange: "NASDAQ" },
        { symbol: "GLD", name: "SPDR Gold Trust", exchange: "NYSE" },
        { symbol: "SAP.DE", name: "SAP SE", exchange: "XETRA" },
        { symbol: "THYAO.IS", name: "Turkish Airlines", exchange: "BIST" },
        { symbol: "ASELS.IS", name: "Aselsan", exchange: "BIST" },
        { symbol: "GARAN.IS", name: "Garanti BBVA", exchange: "BIST" },
        { symbol: "TUPRS.IS", name: "Tupras", exchange: "BIST" },
        { symbol: "BIMAS.IS", name: "BIM Stores", exchange: "BIST" },
        { symbol: "KCHOL.IS", name: "Koc Holding", exchange: "BIST" },
        { symbol: "PPF-TR", name: "TEFAS Money Market Fund", exchange: "TEFAS" }
      ];
      const tickerSearchCache = new Map();
      let tickerSearchTimer = null;
      let tickerSearchAbort = null;
      let currentDropdownItems = DEFAULT_TICKER_ITEMS;
      let activeDropdownIdx = -1;

      const searchEndpointBase =
        window.THETAPANE_API_URL
          ? window.THETAPANE_API_URL.replace(/\/v1\/portfolio\/risk-suite\/?$/, "")
          : window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
          ? "http://localhost:8000"
          : "https://api.thetapane.com";

      const closeTickerDropdown = () => {
        tickerDropdownEl.hidden = true;
        tickerInputEl.setAttribute("aria-expanded", "false");
        activeDropdownIdx = -1;
      };

      const selectTickerItem = (item) => {
        if (!item) return;
        tickerInputEl.value = item.symbol;
        closeTickerDropdown();
        const wInput = document.getElementById("add-weight-input");
        if (wInput) wInput.focus();
      };

      const renderTickerDropdown = (items, emptyMsg) => {
        currentDropdownItems = items;
        activeDropdownIdx = -1;
        if (!items.length) {
          if (emptyMsg) {
            tickerDropdownEl.innerHTML = `<div class="tt-td-empty">${escapeHtml(emptyMsg)}</div>`;
            tickerDropdownEl.hidden = false;
            tickerInputEl.setAttribute("aria-expanded", "true");
          } else {
            closeTickerDropdown();
          }
          return;
        }
        tickerDropdownEl.innerHTML = items
          .map(
            (it, idx) => `
            <button type="button" class="tt-td-item" role="option" data-td-idx="${idx}">
              <span class="tt-td-sym">${escapeHtml(it.symbol)}</span>
              <span class="tt-td-name">· ${escapeHtml(it.name)}</span>
              <span class="tt-td-exch">${escapeHtml(it.exchange)}</span>
            </button>
          `
          )
          .join("");
        tickerDropdownEl.hidden = false;
        tickerInputEl.setAttribute("aria-expanded", "true");

        tickerDropdownEl.querySelectorAll("[data-td-idx]").forEach((btn) => {
          btn.addEventListener("mousedown", (e) => {
            e.preventDefault();
            const idx = Number(btn.getAttribute("data-td-idx"));
            selectTickerItem(currentDropdownItems[idx]);
          });
        });
      };

      const highlightDropdownIdx = (nextIdx) => {
        const btns = tickerDropdownEl.querySelectorAll(".tt-td-item");
        if (!btns.length) return;
        activeDropdownIdx = ((nextIdx % btns.length) + btns.length) % btns.length;
        btns.forEach((b, i) => b.classList.toggle("is-active", i === activeDropdownIdx));
        btns[activeDropdownIdx].scrollIntoView({ block: "nearest" });
      };

      tickerInputEl.addEventListener("focus", () => {
        const q = tickerInputEl.value.trim();
        if (!q) {
          renderTickerDropdown(DEFAULT_TICKER_ITEMS);
        } else if (tickerSearchCache.has(q.toLowerCase())) {
          renderTickerDropdown(tickerSearchCache.get(q.toLowerCase()));
        }
      });

      tickerInputEl.addEventListener("blur", () => {
        setTimeout(closeTickerDropdown, 120);
      });

      tickerInputEl.addEventListener("keydown", (e) => {
        if (tickerDropdownEl.hidden) return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          highlightDropdownIdx(activeDropdownIdx + 1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          highlightDropdownIdx(activeDropdownIdx <= 0 ? currentDropdownItems.length - 1 : activeDropdownIdx - 1);
        } else if (e.key === "Enter" && activeDropdownIdx >= 0 && currentDropdownItems[activeDropdownIdx]) {
          e.preventDefault();
          selectTickerItem(currentDropdownItems[activeDropdownIdx]);
        } else if (e.key === "Escape") {
          e.preventDefault();
          closeTickerDropdown();
        }
      });

      tickerInputEl.addEventListener("input", () => {
        const q = tickerInputEl.value.trim();
        if (tickerSearchTimer) clearTimeout(tickerSearchTimer);

        if (!q) {
          if (tickerSearchAbort) tickerSearchAbort.abort();
          if (document.activeElement === tickerInputEl) {
            renderTickerDropdown(DEFAULT_TICKER_ITEMS);
          } else {
            closeTickerDropdown();
          }
          return;
        }

        const cacheKey = q.toLowerCase();
        // Immediate local filter while API responds
        const localHits = DEFAULT_TICKER_ITEMS.filter(
          (it) =>
            it.symbol.toLowerCase().includes(cacheKey) ||
            it.name.toLowerCase().includes(cacheKey) ||
            it.exchange.toLowerCase().includes(cacheKey)
        );
        if (tickerSearchCache.has(cacheKey)) {
          renderTickerDropdown(tickerSearchCache.get(cacheKey));
          return;
        }
        if (localHits.length) {
          renderTickerDropdown(localHits);
        }

        tickerSearchTimer = setTimeout(async () => {
          if (tickerSearchAbort) tickerSearchAbort.abort();
          tickerSearchAbort = new AbortController();
          try {
            const url = `${searchEndpointBase}/v1/tickers/search?q=${encodeURIComponent(q)}&limit=12`;
            const resp = await fetch(url, {
              headers: { Accept: "application/json" },
              signal: tickerSearchAbort.signal
            });
            if (!resp.ok) return;
            const data = await resp.json();
            if (data && Array.isArray(data.results)) {
              const items = data.results.map((r) => ({
                symbol: r.symbol,
                name: r.name || r.symbol,
                exchange: r.exchange || "GLOBAL"
              }));
              tickerSearchCache.set(cacheKey, items);
              if (
                document.activeElement === tickerInputEl &&
                tickerInputEl.value.trim().toLowerCase() === cacheKey
              ) {
                renderTickerDropdown(
                  items,
                  state.lang === "tr" ? "Eşleşen sembol bulunamadı" : "No matching symbols"
                );
              }
            }
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }, 180);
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
        markPresetCustom();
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
       4. VIEW-SPECIFIC INTERACTIVE CONTROLS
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
        lbl.className = val < 0 ? "qp-down" : val > 0 && stateKey !== "ratesBps" && stateKey !== "corrStress" ? "qp-up" : "";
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
        document.getElementById("lbl-shock-eqGlobal").className = "qp-down";
        document.getElementById("slider-eqBist").value = -22;
        document.getElementById("lbl-shock-eqBist").textContent = "-22%";
        document.getElementById("lbl-shock-eqBist").className = "qp-down";
        document.getElementById("slider-rates").value = 200;
        document.getElementById("lbl-shock-rates").textContent = "+200 bps";
        document.getElementById("lbl-shock-rates").className = "";
        document.getElementById("slider-fx").value = 15;
        document.getElementById("lbl-shock-fx").textContent = "+15%";
        document.getElementById("lbl-shock-fx").className = "qp-up";
        document.getElementById("slider-corr").value = 0.85;
        document.getElementById("lbl-shock-corr").textContent = "0.85";
        document.getElementById("lbl-shock-corr").className = "";
        state.activeScenario = "custom";
        document.querySelectorAll("[data-scenario]").forEach((b) => {
          b.classList.toggle("is-active", b.getAttribute("data-scenario") === "custom");
        });
        recomputeAndRender(false);
      });
    }

    /* ------------------------------------------------------------------
       5. RENDER FUNCTIONS FOR SIDEBAR TABLE, TOP PARAM BAR & ALL 6 VIEWS
       ------------------------------------------------------------------ */
    function updateSidebarSummaryAndCvarCells(snap) {
      const dict = window.THETATERMINAL_I18N[state.lang];
      const badge = document.getElementById("weight-sum-badge");
      const isExact = Math.abs(snap.rawSum - 100) < 0.15;
      if (badge) {
        badge.className = `tt-weight-status ${isExact ? "is-valid" : "is-warn"}`;
        badge.textContent = isExact
          ? dict["sb.valid100"]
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

      const tbody = document.getElementById("positions-table-body");
      if (tbody) {
        snap.assets.forEach((a, idx) => {
          const cell = tbody.querySelector(`[data-cvar-idx="${idx}"]`);
          const attr = snap.attribution[idx];
          if (cell && attr) {
            const isOver = attr.riskSharePct > a.w * 100 * 1.15;
            const isHedge = attr.riskSharePct <= 0 || attr.concentrationRatio < 0.75;
            const valClean = Math.abs(attr.riskSharePct) < 0.05 ? 0 : attr.riskSharePct;
            cell.textContent = `${valClean.toFixed(1)}%`;
            cell.className = `num ${isOver ? "qp-down" : isHedge ? "qp-up" : ""}`;
          }
        });
      }

      document.getElementById("sb-pos-count").textContent = String(snap.assets.length);
      document.getElementById("sb-enb").textContent = snap.enb.toFixed(2);
      document.getElementById("sb-div-benefit").textContent = `+${snap.divBenefitPct.toFixed(1)}%`;
    }

    function renderSidebarPositions(snap) {
      const tbody = document.getElementById("positions-table-body");
      if (tbody) {
        tbody.innerHTML = snap.assets
          .map((a, idx) => {
            const attr = snap.attribution[idx];
            const isOver = attr.riskSharePct > a.w * 100 * 1.15;
            const isHedge = attr.riskSharePct <= 0 || attr.concentrationRatio < 0.75;
            const valClean = Math.abs(attr.riskSharePct) < 0.05 ? 0 : attr.riskSharePct;
            return `
              <tr data-pos-idx="${idx}">
                <td class="sym" title="${escapeHtml(a.name)}">${escapeHtml(a.ticker)}</td>
                <td class="mkt">${escapeHtml(shortExchange(a.market))}</td>
                <td class="num">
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
                </td>
                <td class="num ${isOver ? "qp-down" : isHedge ? "qp-up" : ""}" data-cvar-idx="${idx}">${valClean.toFixed(1)}%</td>
                <td class="act">
                  ${
                    snap.assets.length > 1
                      ? `<button type="button" class="tt-remove-btn" data-remove-idx="${idx}" title="Remove">×</button>`
                      : ""
                  }
                </td>
              </tr>
            `;
          })
          .join("");

        tbody.querySelectorAll("[data-weight-idx]").forEach((inp) => {
          inp.addEventListener("input", () => {
            const i = Number(inp.getAttribute("data-weight-idx"));
            if (state.positions[i]) {
              state.positions[i].weight = Math.max(0, Number(inp.value) || 0);
              markPresetCustom();
              recomputeAndRender(false);
            }
          });
          inp.addEventListener("change", () => {
            recomputeAndRender(true);
          });
        });

        tbody.querySelectorAll("[data-remove-idx]").forEach((rm) => {
          rm.addEventListener("click", () => {
            const i = Number(rm.getAttribute("data-remove-idx"));
            if (state.positions.length > 1) {
              state.positions.splice(i, 1);
              markPresetCustom();
              recomputeAndRender(true);
            }
          });
        });
      }

      updateSidebarSummaryAndCvarCells(snap);
    }

    function renderContextMetrics(snap) {
      const navEl = document.getElementById("ctx-notional-val");
      const esEl = document.getElementById("ctx-es-val");
      if (navEl) navEl.textContent = fmtMoney(snap.notional, false);
      if (esEl) {
        esEl.textContent = `-${snap.varModels.mc.es975Pct.toFixed(2)}% (${fmtMoney(-snap.varModels.mc.es975Amt, true)})`;
      }
    }

    function renderOverviewView(snap) {
      const tr = state.lang === "tr";
      const isLight = document.documentElement.dataset.theme === "light";

      // Neutral white for baseline metrics; semantic green (#30A46C) for positive ratios; semantic red (#E5484D) for drawdowns/breaches
      const annDays = snap.annDays || 252;
      document.getElementById("kpi-hist-vol").textContent = `${snap.histVolPct.toFixed(2)}%`;
      document.getElementById("kpi-hist-vol-sub").textContent = `${tr ? "Günlük σ" : "Daily σ"}: ${(snap.histVolPct / Math.sqrt(annDays)).toFixed(2)}%`;

      const ewmaEl = document.getElementById("kpi-ewma-vol");
      ewmaEl.textContent = `${snap.ewmaVolPct.toFixed(2)}%`;
      ewmaEl.className = `tt-kpi-val ${snap.volRegimeRatio >= 1.20 ? "qp-down" : snap.volRegimeRatio <= 0.95 ? "qp-up" : ""}`;
      document.getElementById("kpi-ewma-regime").textContent = `${tr ? "Rejim" : "Regime"}: ${snap.volRegimeRatio.toFixed(2)}x`;
      document.getElementById("vol-regime-meta").textContent = `λ = ${state.lambda}`;

      document.getElementById("kpi-max-dd").textContent = `${snap.maxDrawdownPct.toFixed(2)}%`;
      document.getElementById("kpi-max-dd-amt").textContent = fmtMoney((snap.maxDrawdownPct / 100) * snap.notional, true);

      document.getElementById("kpi-beta").textContent =
        snap.portBeta !== null && snap.portBeta !== undefined && Number.isFinite(snap.portBeta)
          ? snap.portBeta.toFixed(2)
          : "N/A";
      document.getElementById("kpi-beta-sub").textContent = `vs. ${state.benchmark}`;

      const sharpeEl = document.getElementById("kpi-sharpe");
      sharpeEl.textContent = `${snap.sharpe > 0 ? "+" : ""}${snap.sharpe.toFixed(2)}`;
      sharpeEl.className = `tt-kpi-val ${snap.sharpe > 0 ? "qp-up" : snap.sharpe < 0 ? "qp-down" : ""}`;

      const sortinoEl = document.getElementById("kpi-sortino");
      sortinoEl.textContent = `${snap.sortino > 0 ? "+" : ""}${snap.sortino.toFixed(2)}`;
      sortinoEl.className = `tt-kpi-val ${snap.sortino > 0 ? "qp-up" : snap.sortino < 0 ? "qp-down" : ""}`;

      Charts.renderVolatilityChart(
        document.getElementById("chart-volatility"),
        snap.volSeriesHist,
        snap.volSeriesEwma,
        state.lambda,
        state.lang,
        snap.chartDates
      );
      Charts.renderDrawdownChart(
        document.getElementById("chart-drawdown"),
        snap.ddSeries,
        snap.maxDrawdownPct,
        state.lang,
        snap.chartDates
      );

      // Clean High-Contrast Monochrome / Two-Tone Correlation Matrix
      const corrMeta = document.getElementById("corr-div-meta");
      if (corrMeta) {
        corrMeta.textContent = `DIV ${snap.divRatio.toFixed(2)}x`;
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
                let color = "var(--fg)";
                let weight = "400";

                if (i === j) {
                  bg = isLight ? "rgba(9, 9, 11, 0.06)" : "rgba(244, 244, 245, 0.09)";
                  weight = "600";
                } else if (v >= 0.65) {
                  bg = "var(--down-bg)";
                  color = "var(--down)";
                  weight = "600";
                } else if (v > 0.05) {
                  const alpha = isLight ? (v * 0.09).toFixed(3) : (v * 0.15).toFixed(3);
                  bg = isLight ? `rgba(9, 9, 11, ${alpha})` : `rgba(244, 244, 245, ${alpha})`;
                } else if (v <= -0.10) {
                  bg = "var(--up-bg)";
                  color = "var(--up)";
                  weight = "600";
                } else {
                  color = "var(--fg-muted)";
                }

                return `<td class="tt-corr-cell" style="background:${bg};color:${color};font-weight:${weight};" title="${escapeHtml(rowAsset.ticker)} × ${escapeHtml(snap.assets[j].ticker)}: ρ = ${v.toFixed(2)}">${v.toFixed(2)}</td>`;
              })
              .join("");
            return `<tr><th>${escapeHtml(rowAsset.ticker)}</th>${cells}</tr>`;
          })
          .join("");

        corrWrap.innerHTML = `
          <table class="tt-corr-matrix" aria-label="Portfolio Correlation Matrix">
            <thead><tr><th>ρ (${state.lookback}${tr ? "G" : "D"})</th>${heads}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        `;
      }

      // Moments & Diagnostics Table
      const momBody = document.getElementById("moments-table-body");
      if (momBody) {
        const hasExactCalmar = Object.prototype.hasOwnProperty.call(snap, "calmar");
        const calmar = hasExactCalmar
          ? snap.calmar
          : Math.abs(snap.maxDrawdownPct) >= 1e-4
          ? (snap.sharpe * snap.histVolPct + state.rf) / Math.abs(snap.maxDrawdownPct)
          : null;
        const calmarHtml =
          calmar === null || !Number.isFinite(calmar)
            ? `<span style="color:var(--fg-muted);">—</span>`
            : `<span class="${calmar > 0 ? "qp-up" : calmar < 0 ? "qp-down" : ""}">${calmar > 0 ? "+" : ""}${calmar.toFixed(2)}</span>`;
        const skewDesc =
          snap.skewness < -0.15
            ? tr ? "Sol kuyruk asimetrisi (negatif)" : "Left-tail asymmetry (negative)"
            : snap.skewness > 0.15
            ? tr ? "Sağ kuyruk asimetrisi (pozitif)" : "Right-tail asymmetry (positive)"
            : tr ? "Yaklaşık simetrik dağılım" : "Near-symmetric distribution";
        const rows = [
          [
            tr ? "Çarpıklık (Skewness)" : "Portfolio Skewness",
            `<span class="${snap.skewness < -0.25 ? "qp-down" : snap.skewness > 0.05 ? "qp-up" : ""}">${snap.skewness > 0 ? "+" : ""}${snap.skewness.toFixed(2)}</span>`,
            skewDesc
          ],
          [
            tr ? "Aşırı Basıklık (Excess Kurtosis)" : "Excess Kurtosis",
            `<span class="${snap.kurtosis > 1.5 ? "qp-down" : ""}">${snap.kurtosis > 0 ? "+" : ""}${snap.kurtosis.toFixed(2)}</span>`,
            tr ? "Normal = 0.00 (Leptokurtik)" : "Gaussian = 0.00 (Fat-tailed)"
          ],
          [
            tr ? "EWMA / Tarihsel Vol Oranı" : "EWMA / Hist Vol Ratio",
            `<span class="${snap.volRegimeRatio >= 1.20 ? "qp-down" : snap.volRegimeRatio <= 0.96 ? "qp-up" : ""}">${snap.volRegimeRatio.toFixed(2)}x</span>`,
            snap.volRegimeRatio > 1.05
              ? tr ? "Kısa vadeli vol genişlemesi" : "Short-term vol expansion"
              : tr ? "Dengeli volatilite rejimi" : "Contained vol regime"
          ],
          [
            tr ? "Efektif Bağımsız Pozisyon (ENB)" : "Effective Number of Bets",
            `${snap.enb.toFixed(2)} / ${snap.assets.length}`,
            tr ? "Korelasyon-düzeltilmiş genişlik" : "Correlation-adjusted breadth"
          ],
          [
            tr ? "Çeşitlendirme Kazancı" : "Diversification Gain",
            `<span class="qp-up">+${snap.divBenefitPct.toFixed(1)}%</span>`,
            tr ? "Tekil ağırlıklı vol toplamına göre risk indirimi" : "Risk reduction vs. standalone weighted sum"
          ],
          [
            tr ? "Calmar Oranı (CAGR / |Max DD|)" : "Calmar Ratio (CAGR / |Max DD|)",
            calmarHtml,
            tr ? "Çekilmeye göre yıllık bileşik getiri" : "Compound annual return / |Max DD|"
          ]
        ];
        momBody.innerHTML = rows
          .map(
            (r) => `
            <tr>
              <td><strong>${r[0]}</strong><div style="font-size:10.5px;color:var(--fg-muted);">${r[2]}</div></td>
              <td class="num" style="font-size:12.5px;font-weight:600;">${r[1]}</td>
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
          ? `KUYRUK PRİMİ: MC ES +%${tailPremium} vs NORMAL`
          : `TAIL PREMIUM: MC ES +${tailPremium}% vs GAUSSIAN`;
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
          ? `<th>RİSK METRİĞİ (${state.horizon}G UFUK)</th><th class="num">TARİHSEL</th><th class="num">PARAMETRİK</th><th class="num">MONTE CARLO (10K t)</th><th class="num">MC PARASAL KAYIP</th>`
          : `<th>RISK METRIC (${state.horizon}D HORIZON)</th><th class="num">HISTORICAL</th><th class="num">PARAMETRIC</th><th class="num">MONTE CARLO (10K t)</th><th class="num">MC MONETARY LOSS</th>`;

        const rows = [
          [
            tr ? "95% VaR (Masa Eşiği)" : "95% VaR (Desk Threshold)",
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
            "97.5% Expected Shortfall (Basel III / FRTB)",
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
              <td class="num qp-down" style="font-weight:600;">-${r[3].toFixed(2)}%</td>
              <td class="num qp-down">${fmtMoney(-r[4], false)}</td>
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
        mc: "MC + EWMA",
        hist: tr ? `Tarihsel (${state.lookback}G)` : `Historical (${state.lookback}D)`,
        param: tr ? "Parametrik (EWMA)" : "Parametric (EWMA)"
      };

      // Localize backtest segmented tabs
      const btTabs = document.querySelectorAll("[data-bt-model]");
      btTabs.forEach((b) => {
        const k = b.getAttribute("data-bt-model");
        if (modelLabels[k]) b.textContent = modelLabels[k];
      });

      // Matte Traffic Light Lamps
      document.getElementById("lamp-green").classList.toggle("is-lit", st.zone === "green");
      document.getElementById("lamp-yellow").classList.toggle("is-lit", st.zone === "yellow");
      document.getElementById("lamp-red").classList.toggle("is-lit", st.zone === "red");

      const zoneBadge = document.getElementById("bt-zone-badge");
      if (zoneBadge) {
        if (st.zone === "green") {
          zoneBadge.className = "tt-status-tag tt-status-tag--green";
          zoneBadge.textContent = tr ? "YEŞİL BÖLGE" : "GREEN ZONE";
        } else if (st.zone === "yellow") {
          zoneBadge.className = "tt-status-tag tt-status-tag--yellow";
          zoneBadge.textContent = tr ? "SARI BÖLGE" : "YELLOW ZONE";
        } else {
          zoneBadge.className = "tt-status-tag tt-status-tag--red";
          zoneBadge.textContent = tr ? "KIRMIZI BÖLGE" : "RED ZONE";
        }
      }

      document.getElementById("bt-breach-count").textContent = `${st.breaches} / ${st.T} ${tr ? "Gün" : "Days"}`;
      document.getElementById("bt-obs-rate").textContent = tr
        ? `Gözlenen: %${st.obsRatePct.toFixed(2)} (Beklenen: %1.00)`
        : `Observed: ${st.obsRatePct.toFixed(2)}% (Expected: 1.00%)`;
      document.getElementById("bt-basel-mult").textContent = tr
        ? `Sermaye Çarpanı: k = ${st.multiplier} (+${st.plusFactor})`
        : `Capital Multiplier: k = ${st.multiplier} (+${st.plusFactor})`;

      // Kupiec POF
      const kBadge = document.getElementById("bt-kupiec-verdict");
      kBadge.className = `tt-status-tag ${st.passUc ? "tt-status-tag--green" : "tt-status-tag--red"}`;
      kBadge.textContent = st.passUc ? "PASS" : "FAIL";

      document.getElementById("bt-lr-uc").textContent = st.lrUc.toFixed(3);
      const pUcEl = document.getElementById("bt-pval-uc");
      pUcEl.textContent = st.pValUc.toFixed(3);
      pUcEl.className = st.passUc ? "qp-up" : "qp-down";

      document.getElementById("bt-kupiec-note").textContent = st.passUc
        ? tr
          ? `LR_uc (${st.lrUc.toFixed(2)}) < 3.841: Aşım sıklığı %99 güven düzeyiyle uyumlu.`
          : `LR_uc (${st.lrUc.toFixed(2)}) < 3.841: Exception frequency consistent with 99% calibration.`
        : st.obsRatePct < 1.0
        ? tr
          ? `LR_uc (${st.lrUc.toFixed(2)}) > 3.841: Aşım oranı %1'in altında — model fazla muhafazakâr (kuyruk riskini abartıyor).`
          : `LR_uc (${st.lrUc.toFixed(2)}) > 3.841: Exception rate below 1% — model is overly conservative (overestimates tail risk).`
        : tr
        ? `LR_uc (${st.lrUc.toFixed(2)}) > 3.841: Aşım oranı %1'in üzerinde — model kuyruk riskini eksik tahmin ediyor.`
        : `LR_uc (${st.lrUc.toFixed(2)}) > 3.841: Exception rate exceeds 1% — model systematically underestimates tail losses.`;

      // Christoffersen
      const cPass = st.passInd && st.passCc;
      const cBadge = document.getElementById("bt-christ-verdict");
      cBadge.className = `tt-status-tag ${cPass ? "tt-status-tag--green" : "tt-status-tag--red"}`;
      cBadge.textContent = cPass
        ? tr ? "BAĞIMSIZ" : "INDEPENDENT"
        : tr ? "KÜMELENME" : "CLUSTERED";

      document.getElementById("bt-lr-ind").textContent = st.lrInd.toFixed(3);
      document.getElementById("bt-pval-ind").textContent = `p = ${st.pValInd.toFixed(3)} · χ²(1)<3.84`;
      document.getElementById("bt-lr-cc").textContent = st.lrCc.toFixed(3);
      document.getElementById("bt-pval-cc").textContent = `p = ${st.pValCc.toFixed(3)} · χ²(2)<5.99`;

      const mkHead = document.getElementById("bt-markov-head");
      if (mkHead) {
        mkHead.innerHTML = tr
          ? `<th>MARKOV (t-1 → t)</th><th>t = 0 (Temiz)</th><th>t = 1 (Aşım)</th>`
          : `<th>MARKOV (t-1 → t)</th><th>t = 0 (Clean)</th><th>t = 1 (Breach)</th>`;
      }
      document.getElementById("bt-n00").textContent = String(st.n00);
      document.getElementById("bt-n01").textContent = String(st.n01);
      document.getElementById("bt-n10").textContent = String(st.n10);
      const n11El = document.getElementById("bt-n11");
      n11El.textContent = String(st.n11);
      n11El.className = st.n11 > 0 ? "qp-down" : "qp-up";

      Charts.renderBacktestChart(
        document.getElementById("chart-backtest"),
        snap.backtest.returnsPct,
        snap.backtest.envelopesPct[key],
        st.hits,
        modelLabels[key],
        state.lang,
        snap.backtest.dates
      );

      // Tri-Model Scorecard Table
      const scHead = document.getElementById("bt-scorecard-head");
      const scBody = document.getElementById("bt-scorecard-body");
      if (scHead && scBody) {
        scHead.innerHTML = tr
          ? `<th>MODEL</th><th class="num">AŞIM (250G)</th><th class="num">KUPIEC LR_uc</th><th class="num">CHRIST. LR_ind</th><th class="num">BİRLEŞİK LR_cc</th><th class="num">KÜME (n₁₁)</th><th class="num">BASEL BÖLGESİ</th>`
          : `<th>ENGINE</th><th class="num">BREACHES (250D)</th><th class="num">KUPIEC LR_uc</th><th class="num">CHRIST. LR_ind</th><th class="num">JOINT LR_cc</th><th class="num">CLUSTER (n₁₁)</th><th class="num">BASEL ZONE</th>`;

        scBody.innerHTML = ["mc", "hist", "param"]
          .map((mKey) => {
            const s = snap.backtest.stats[mKey];
            const zCls =
              s.zone === "green"
                ? "tt-status-tag--green"
                : s.zone === "yellow"
                ? "tt-status-tag--yellow"
                : "tt-status-tag--red";
            const zTxt =
              s.zone === "green"
                ? tr ? `YEŞİL (k=${s.multiplier})` : `GREEN (k=${s.multiplier})`
                : s.zone === "yellow"
                ? tr ? `SARI (k=${s.multiplier})` : `YELLOW (k=${s.multiplier})`
                : tr ? `KIRMIZI (k=${s.multiplier})` : `RED (k=${s.multiplier})`;
            return `
              <tr style="${mKey === key ? "background:var(--bg-selected);" : ""}">
                <td><strong>${modelLabels[mKey]}</strong></td>
                <td class="num">${s.breaches} (${s.obsRatePct.toFixed(1)}%)</td>
                <td class="num ${s.passUc ? "qp-up" : "qp-down"}">${s.lrUc.toFixed(2)} (p=${s.pValUc.toFixed(2)})</td>
                <td class="num ${s.passInd ? "qp-up" : "qp-down"}">${s.lrInd.toFixed(2)} (p=${s.pValInd.toFixed(2)})</td>
                <td class="num ${s.passCc ? "qp-up" : "qp-down"}">${s.lrCc.toFixed(2)} (p=${s.pValCc.toFixed(2)})</td>
                <td class="num ${s.n11 > 0 ? "qp-down" : "qp-up"}">${s.n11}</td>
                <td class="num"><span class="tt-status-tag ${zCls}">${zTxt}</span></td>
              </tr>
            `;
          })
          .join("");
      }
    }

    function renderStressView(snap) {
      const tr = state.lang === "tr";
      const titles = {
        gfc2008: tr ? "2008 KÜRESEL FİNANS KRİZİ" : "2008 GLOBAL FINANCIAL CRISIS",
        covid2020: tr ? "MART 2020 COVID-19 ŞOKU" : "MARCH 2020 COVID-19 SHOCK",
        rates2022: tr ? "2022 KÜRESEL FAİZ ŞOKU" : "2022 GLOBAL RATE SHOCK",
        custom: tr ? "ÖZEL FAKTÖR SENARYOSU" : "CUSTOM FACTOR SCENARIO"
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

      const kpiPct = document.getElementById("st-kpi-pct");
      kpiPct.textContent = `${active.totalPct >= 0 ? "+" : ""}${active.totalPct.toFixed(2)}%`;
      kpiPct.className = `tt-kpi-val ${active.totalPct < 0 ? "qp-down" : "qp-up"}`;

      const kpiAmt = document.getElementById("st-kpi-amt");
      kpiAmt.textContent = fmtMoney(active.totalAmt, true);
      kpiAmt.className = `tt-kpi-val ${active.totalAmt < 0 ? "qp-down" : "qp-up"}`;

      const esLabelEl = document.getElementById("st-kpi-es-label");
      if (esLabelEl) {
        esLabelEl.textContent = tr
          ? `STRESLİ ES (${state.horizon}G)`
          : `STRESSED ES (${state.horizon}D)`;
      }
      document.getElementById("st-kpi-es").textContent = `-${active.stressedEs975Pct.toFixed(2)}%`;
      document.getElementById("st-kpi-vol").textContent = `${active.stressedVolPct.toFixed(1)}%`;

      const noteEl = document.getElementById("stress-regime-note");
      if (noteEl) {
        if (state.activeScenario === "rates2022") {
          noteEl.hidden = false;
          noteEl.textContent =
            active.totalPct > 0
              ? tr
                ? "Gerçekleşen Oca–Eki 2022 dönem getirisi: BIST hisseleri 2022'de enflasyon rallisiyle USD bazlı dahi güçlü yükselerek ABD hisse ve tahvil kayıplarını telafi etti."
                : "Realized Jan–Oct 2022 regime return: BIST equities rallied sharply in both nominal and USD terms during 2022, offsetting US equity and duration drawdowns."
              : tr
              ? "Gerçekleşen Oca–Eki 2022 (Fed +300 bps) dönemi: baz para birimine çevrilmiş pencere başı-sonu kümülatif getiri."
              : "Realized Jan–Oct 2022 (Fed +300 bps) regime: cumulative window return (start-to-end) converted to base currency.";
        } else {
          noteEl.hidden = true;
          noteEl.textContent = "";
        }
      }

      const stHead = document.getElementById("stress-table-head");
      const stBody = document.getElementById("stress-table-body");
      if (stHead && stBody) {
        stHead.innerHTML = tr
          ? `<th>SEMBOL</th><th class="num">AĞ.</th><th class="num">ŞOK</th><th class="num">ETKİ</th><th class="num">PARASAL P&amp;L</th>`
          : `<th>SYMBOL</th><th class="num">WT</th><th class="num">SHOCK</th><th class="num">IMPACT</th><th class="num">P&amp;L</th>`;

        stBody.innerHTML = active.rows
          .map(
            (r) => `
            <tr>
              <td><strong class="mono">${escapeHtml(r.ticker)}</strong></td>
              <td class="num">${r.weightPct.toFixed(1)}%</td>
              <td class="num ${r.assetShockPct < 0 ? "qp-down" : r.assetShockPct > 0 ? "qp-up" : ""}">${r.assetShockPct > 0 ? "+" : ""}${r.assetShockPct.toFixed(1)}%</td>
              <td class="num ${r.contribPct < 0 ? "qp-down" : r.contribPct > 0 ? "qp-up" : ""}" style="font-weight:600;">${r.contribPct > 0 ? "+" : ""}${r.contribPct.toFixed(2)}%</td>
              <td class="num ${r.contribAmt < 0 ? "qp-down" : r.contribAmt > 0 ? "qp-up" : ""}">${r.contribAmt > 0 ? "+" : ""}${fmtMoney(r.contribAmt, true)}</td>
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
        ? `${top.ticker} sermayenin %${top.weightPct.toFixed(1)}'ini taşırken ${top.concentrationRatio.toFixed(2)}x kovaryans yoğunlaşma çarpanıyla toplam %99 VaR'ın (${fmtMoney(-snap.varModels.mc.var99Amt, false)}) ${fmtMoney(-top.compVarAmt, false)}'lık kısmını üretiyor.`
        : `${top.ticker} holds ${top.weightPct.toFixed(1)}% of capital but drives a ${top.concentrationRatio.toFixed(2)}x concentration multiplier (${fmtMoney(-top.compVarAmt, false)} of ${fmtMoney(-snap.varModels.mc.var99Amt, false)} total 99% VaR).`;

      const undivSum = snap.attribution.reduce((s, r) => s + (r.weightPct / 100) * r.standaloneVarPct, 0);
      document.getElementById("rc-undiv-var").textContent = `-${undivSum.toFixed(2)}%`;
      document.getElementById("rc-div-var").textContent = `-${snap.varModels.mc.var99Pct.toFixed(2)}%`;

      Charts.renderAttributionBars(document.getElementById("chart-attribution-bars"), snap.attribution, state.lang);

      const rcHead = document.getElementById("rc-table-head");
      const rcBody = document.getElementById("rc-table-body");
      if (rcHead && rcBody) {
        rcHead.innerHTML = tr
          ? `<th>SEMBOL</th><th class="num">AĞ.</th><th class="num">RİSK %</th><th class="num">cVaR</th><th class="num">PARASAL</th><th class="num">mVaR</th><th class="num">iVaR</th>`
          : `<th>SYMBOL</th><th class="num">WT</th><th class="num">RISK %</th><th class="num">cVaR</th><th class="num">cVaR $</th><th class="num">mVaR</th><th class="num">iVaR</th>`;

        rcBody.innerHTML = snap.attribution
          .slice()
          .sort((a, b) => b.riskSharePct - a.riskSharePct)
          .map((r) => {
            const isOver = r.riskSharePct > r.weightPct * 1.15;
            const isHedge = r.riskSharePct <= 0 || r.concentrationRatio < 0.75;
            const shareClean = Math.abs(r.riskSharePct) < 0.05 ? 0 : r.riskSharePct;
            const cPct = fmtVarLossPct(r.compVarPct);
            const cAmt = fmtVarLossMoney(r.compVarAmt, true);
            const mPct = fmtVarLossPct(r.marginalVarPct);
            const iPct = fmtVarLossPct(r.incVarPct);
            return `
              <tr>
                <td><strong class="mono">${escapeHtml(r.ticker)}</strong></td>
                <td class="num">${r.weightPct.toFixed(1)}%</td>
                <td class="num ${isOver ? "qp-down" : isHedge ? "qp-up" : ""}" style="font-weight:600;">${shareClean > 0 ? "" : ""}${shareClean.toFixed(1)}%</td>
                <td class="num ${cPct.cls}">${cPct.text}</td>
                <td class="num ${cAmt.cls}">${cAmt.text}</td>
                <td class="num ${mPct.cls}">${mPct.text}</td>
                <td class="num ${iPct.cls}">${iPct.text}</td>
              </tr>
            `;
          })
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
          body: "σ²_t = λ · σ²_{t-1} + (1 - λ) · r²_{t-1}   (λ = 0.94)"
        },
        {
          tag: tr ? "PARAMETRİK %99 VaR & FRTB %97,5 ES" : "PARAMETRIC 99% VaR & FRTB 97.5% ES",
          body: "VaR_0.99 = -μ_p·h + 2.3263 · σ_p√h   |   ES_0.975 = -μ_p·h + σ_p√h · [φ(z_0.975) / 0.025]"
        },
        {
          tag: tr ? "CHOLESKY MONTE CARLO & KALIN KUYRUK ES" : "CHOLESKY MONTE CARLO & FAT-TAIL ES",
          body: "Σ = L · Lᵀ ,  r^(k) = μ + L · ε^(k)  (ε ~ Student-t_ν)  |  ES_α = -E[ R_p | R_p ≤ -VaR_α ]"
        },
        {
          tag: tr ? "EULER RİSK KATKISI (COMPONENT VaR)" : "EULER RISK ATTRIBUTION (COMPONENT VaR)",
          body: "mVaR_i = ∂VaR_p / ∂w_i = -μ_i·h + k_α · (Σ_h w)_i / σ_h   |   cVaR_i = w_i · mVaR_i   (Σ cVaR_i = VaR_p)"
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
            "<strong>1. Doğrusal Portföy Toplamsallığı:</strong> Portföy getirisi bileşen getirilerinin ağırlıklı toplamıdır (delta-bir spot varlıklar için tam geçerlidir; doğrusal olmayan opsiyon gaması hariçtir).",
            "<strong>2. Parametrik Normallik vs. Eliptik Kuyruk:</strong> Varyans-kovaryans VaR çok değişkenli Normal dağılım varsayar; Monte Carlo motoru bunu serbestlik derecesi ν=5 olan Student-t ile gevşetir.",
            "<strong>3. Zaman Ölçekleme (√T Kuralı):</strong> 1 günlük riskten 10 günlük FRTB ufkuna √10 ölçeklemesi sıfır otokorelasyon ve i.i.d. varyans varsayar.",
            "<strong>4. Sürtünmesiz Orta-Fiyat Likiditesi:</strong> Standart VaR piyasa derinliği bozulmadan (slippage olmadan) pozisyon kapatılabildiğini varsayar."
          ]
        : [
            "<strong>1. Linear Portfolio Aggregation:</strong> Portfolio returns equal the weighted sum of constituent returns (exact for delta-one equities/funds; excludes non-linear option gamma).",
            "<strong>2. Gaussian vs. Elliptical Tails:</strong> Parametric VaR assumes multivariate normality; the Monte Carlo engine relaxes this via fat-tailed multivariate Student-t (ν=5) innovations.",
            "<strong>3. Square-Root-of-Time (√T) Scaling:</strong> Scaling 1D risk to 10D FRTB assumes zero serial autocorrelation and i.i.d. variance innovations.",
            "<strong>4. Frictionless Mid-Price Liquidity:</strong> Standard VaR measures mark-to-market loss without endogenous market-impact slippage."
          ];

      document.getElementById("methodology-assumptions").innerHTML = assumptions
        .map((a) => `<div class="tt-meth-item">${a}</div>`)
        .join("");

      const datasources = tr
        ? [
            "<strong>Kurumsal İşlem Düzeltmeli Seriler:</strong> BIST, XETRA, NYSE/NASDAQ temettü ve bölünme arındırılmış günlük basit ayrık getirileri ile TEFAS günlük fon birim pay değerleri.",
            "<strong>Asenkron Borsa Saat Senkronizasyonu:</strong> BIST (18:10 TSI), XETRA (17:30 CET) ve NYSE (16:00 EST) farklı saatlerde kapandığından sahte düşük korelasyonu önlemek için örtüşmeli USD-düzeltilmiş pencereler kullanılır.",
            "<strong>Kur & Getiri Eğrileri:</strong> Çoklu döviz çevrimi ve Sharpe artık getirisi için TCMB, ECB ve FRED (SOFR / 10Y) serileri.",
            "<strong>Backend Hesaplama Katmanı:</strong> `api.thetapane.com` üzerinde Python FastAPI + vektörel NumPy/SciPy/ARCH servisi."
          ]
        : [
            "<strong>Corporate-Action Adjusted Series:</strong> Total-return adjusted daily closes across BIST, XETRA, NYSE/NASDAQ equities, and TEFAS fund NAV registries.",
            "<strong>Asynchronous Exchange Clock Alignment:</strong> Because BIST (18:10 TRT), XETRA (17:30 CET), and NYSE (16:00 EST) close asynchronously, cross-market correlations apply overlapping USD-adjusted return windows.",
            "<strong>FX & Yield Curves:</strong> CBRT (TCMB), ECB, and FRED benchmark rates for multi-currency conversion and Sharpe excess returns.",
            "<strong>Backend Engine Target:</strong> Python FastAPI + vectorized NumPy/SciPy/ARCH quantitative service at `api.thetapane.com`."
          ];

      document.getElementById("methodology-datasources").innerHTML = datasources
        .map((d) => `<div class="tt-meth-item">${d}</div>`)
        .join("");

      const failures = tr
        ? [
            {
              title: "1. Krizde Korelasyon Yakınsaması (ρ → 1)",
              desc: "Sakin piyasada 0.25 korelasyonla çeşitlendirme sağlayan hisseler panik satışlarında (2008, Mart 2020) aynı anda nakde çevrildiği için korelasyon 0.85–0.95 bandına sıçrar; normal dönem Σ matrisi çeşitlendirmeyi abartır."
            },
            {
              title: "2. BIST ±%10 Fiyat Marjı & Bastırılmış Volatilite",
              desc: "Günlük taban/tavan devre kesicileri gerçek şoku ardışık günlere yayarak gözlenen varyansı yapay biçimde küçük gösterir, otokorelasyon yaratır ve çıkış likiditesini sıfırlar."
            },
            {
              title: "3. Sabit Pencere 'Hayalet Etkisi' (Ghost Effect)",
              desc: "250 günlük Tarihsel VaR'da büyük bir şok günü 251. günde pencereden çıktığı anda piyasa riski değişmese bile VaR bir gecede düşer. EWMA (λ=0.94) üstel sönümlemeyle bunu yumuşatır."
            },
            {
              title: "4. VaR Kuyruk Körlüğü & Alt-Toplamsallık İhlali",
              desc: "VaR yalnızca %99 kesitini ölçer; eşik aşıldığında kaybın -%3 mü yoksa -%18 mi olacağını görmez. FRTB bu yüzden %97,5 Expected Shortfall'u zorunlu kılar."
            },
            {
              title: "5. Yapısal Para Politikası & Rejim Kırılmaları",
              desc: "Faiz veya enflasyon rejimi sert değiştiğinde son 2 yılın ampirik dağılımı gelecek 10 günün risk dağılımını temsil etmez."
            },
            {
              title: "6. İçsel Likidite ve Kaldıraç Azaltma Sarmalı",
              desc: "Kurumsal masaların aynı anda VaR limitine takılıp satış yapması fiyatları daha da düşüren geri besleme döngüsü yaratır."
            }
          ]
        : [
            {
              title: "1. Crisis Correlation Convergence (ρ → 1)",
              desc: "Assets displaying 0.25 correlation in calm regimes spike toward 0.85–0.95 during dash-for-cash liquidations (2008, Mar 2020), causing peacetime covariance matrices (Σ) to overstate diversification."
            },
            {
              title: "2. Daily Price Limits (BIST ±10%) & Masked Volatility",
              desc: "Exchange circuit breakers truncate observable daily returns across consecutive limit-down sessions, artificially depressing sample variance while eliminating exit liquidity."
            },
            {
              title: "3. Rolling Window 'Ghost Effect'",
              desc: "In a 250-day Historical VaR window, VaR abruptly drops on Day 251 when a major shock exits the sample. EWMA (λ=0.94) mitigates step-function cliffs via exponential decay."
            },
            {
              title: "4. VaR Tail Blindness & Lack of Sub-Additivity",
              desc: "VaR measures only the 99th percentile cutoff while ignoring catastrophic severity beyond it. FRTB mandates 97.5% Expected Shortfall specifically to integrate the left tail."
            },
            {
              title: "5. Structural Monetary & Macro Regime Shifts",
              desc: "Abrupt central-bank policy pivots render backward-looking empirical distributions unrepresentative of forward risk dynamics."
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
            <h4><span class="qp-down">▪</span> ${f.title}</h4>
            <p>${f.desc}</p>
          </article>
        `
        )
        .join("");
    }

    /* ------------------------------------------------------------------
       7. COMMAND PALETTE (⌘K / Ctrl+K)
       ------------------------------------------------------------------ */
    const cmdModal = document.getElementById("cmd-modal");
    const cmdInput = document.getElementById("cmd-search-input");
    const cmdList = document.getElementById("cmd-results-list");

    const COMMANDS = [
      { labelTr: "Volatilite, Drawdown & Korelasyon Matrisi", labelEn: "Volatility, Drawdown & Correlation Matrix", tag: "VIEW", run: () => switchView("overview") },
      { labelTr: "VaR & FRTB %97,5 Expected Shortfall", labelEn: "VaR & FRTB 97.5% Expected Shortfall", tag: "VIEW", run: () => switchView("vares") },
      { labelTr: "Backtesting: Kupiec, Christoffersen & Basel", labelEn: "Backtesting: Kupiec, Christoffersen & Basel", tag: "VIEW", run: () => switchView("backtest") },
      { labelTr: "Stres Testi: 2008, Mart 2020, 2022 & Özel", labelEn: "Stress Testing: 2008, Mar 2020, 2022 & Custom", tag: "VIEW", run: () => switchView("stress") },
      { labelTr: "Risk Katkısı (Euler Component VaR)", labelEn: "Risk Attribution (Euler Component VaR)", tag: "VIEW", run: () => switchView("attribution") },
      { labelTr: "Metodoloji, Formüller & Model Sınırları", labelEn: "Methodology, Formulas & Failure Modes", tag: "VIEW", run: () => switchView("methodology") },
      { labelTr: "Şablon: BIST & Küresel Çekirdek", labelEn: "Preset: BIST & Global Core", tag: "PRESET", run: () => loadPreset("bistGlobal") },
      { labelTr: "Şablon: ABD Teknoloji & Tahvil", labelEn: "Preset: US Tech & Duration", tag: "PRESET", run: () => loadPreset("usTech") },
      { labelTr: "Şablon: BIST 30 Endüstri & Banka", labelEn: "Preset: BIST 30 Industrials & Banks", tag: "PRESET", run: () => loadPreset("bist30") },
      { labelTr: "Ağırlıkları %100'e Tamamla (Normalize)", labelEn: "Normalize Portfolio Weights to 100%", tag: "ACTION", run: () => btnNormalize.click() },
      { labelTr: "Tema Değiştir (Karanlık / Aydınlık)", labelEn: "Toggle Theme (Dark / Light)", tag: "THEME", run: () => themeBtn.click() }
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
          (c) => `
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
            <span><strong>+${escapeHtml(up)}</strong> ${tr ? "sembolünü %10 ağırlıkla ekle" : "add to portfolio with 10% weight"}</span>
            <span class="tt-kbd">ADD</span>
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

    document.getElementById("cmd-palette-btn").addEventListener("click", openCmdModal);
    document.getElementById("cmd-close-btn").addEventListener("click", () => cmdModal.classList.remove("is-open"));
    cmdInput.addEventListener("input", () => renderCmdList(cmdInput.value));

    cmdModal.addEventListener("click", (e) => {
      if (e.target === cmdModal) cmdModal.classList.remove("is-open");
    });

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCmdModal();
      } else if (e.key === "Escape") {
        cmdModal.classList.remove("is-open");
      }
    });

    /* ------------------------------------------------------------------
       8. MASTER RECOMPUTE, LIVE API CONNECTOR & DATA FRESHNESS TIMESTAMP
       ------------------------------------------------------------------ */
    const API_ENDPOINT =
      window.THETAPANE_API_URL ||
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
        ? "http://localhost:8000/v1/portfolio/risk-suite"
        : "https://api.thetapane.com/v1/portfolio/risk-suite");

    let liveFetchTimer = null;
    let liveAbortCtrl = null;
    let isLiveBackend = false;

    function fmtUtcStamp(isoStr) {
      const d = isoStr ? new Date(isoStr) : new Date();
      if (isNaN(d.getTime())) return String(isoStr || "");
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(d.getUTCDate()).padStart(2, "0");
      const hh = String(d.getUTCHours()).padStart(2, "0");
      const mi = String(d.getUTCMinutes()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd} ${hh}:${mi} UTC`;
    }

    function updateCalcMetadataBar(mode, meta, errorMsg) {
      const stampEl = document.getElementById("calc-data-stamp");
      const dotEl = document.getElementById("calc-meta-dot");
      const tr = state.lang === "tr";

      if (!stampEl || !dotEl) return;

      if (mode === "loading") {
        dotEl.className = "tt-calc-meta-dot is-loading";
        stampEl.textContent = tr
          ? "Canlı piyasa verileriyle yeniden hesaplanıyor…"
          : "Recalculating with live market data…";
        return;
      }

      if (mode === "live" && meta) {
        dotEl.className = "tt-calc-meta-dot is-live";
        const asOf = meta.last_market_date || "";
        const fetched = fmtUtcStamp(meta.fetched_at_utc);
        stampEl.textContent = tr
          ? `Bu hesaplamalar ${asOf} piyasa verileriyle yapılmıştır · Çekim: ${fetched}`
          : `Calculations made with market data as of ${asOf} · Fetched ${fetched}`;
        return;
      }

      dotEl.className = "tt-calc-meta-dot";
      const nowStamp = fmtUtcStamp();
      const suffix = errorMsg ? ` (${errorMsg})` : "";
      stampEl.textContent = tr
        ? `Demo önizleme · Hesaplama: ${nowStamp}${suffix}`
        : `Calculations made with demo preview data · ${nowStamp}${suffix}`;
    }

    function renderAllViews(snap, rebuildSidebarTable) {
      if (rebuildSidebarTable) {
        renderSidebarPositions(snap);
      } else {
        updateSidebarSummaryAndCvarCells(snap);
      }
      renderContextMetrics(snap);
      renderOverviewView(snap);
      renderVarEsView(snap);
      renderBacktestView(snap);
      renderStressView(snap);
      renderAttributionView(snap);
    }

    function scheduleLiveBackendFetch(rebuildSidebarTable) {
      if (liveFetchTimer) clearTimeout(liveFetchTimer);
      liveFetchTimer = setTimeout(async () => {
        if (liveAbortCtrl) liveAbortCtrl.abort();
        liveAbortCtrl = new AbortController();

        const reqBody = {
          base_currency: state.currency,
          notional_value: state.notional,
          lookback_days: state.lookback,
          horizon_days: state.horizon,
          ewma_lambda: state.lambda,
          benchmark: state.benchmark,
          positions: state.positions.map((p) => ({
            ticker: p.ticker,
            weight: Number(p.weight) || 0
          })).filter((p) => p.weight > 0),
          custom_stress_vector: state.customStress
        };

        if (!reqBody.positions.length) return;
        updateCalcMetadataBar("loading");

        try {
          const resp = await fetch(API_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(reqBody),
            signal: liveAbortCtrl.signal
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          const liveSnap = await resp.json();
          if (liveSnap && liveSnap.status === "ok" && liveSnap.varModels) {
            isLiveBackend = true;
            latestSnapshot = liveSnap;
            renderAllViews(latestSnapshot, rebuildSidebarTable);
            updateCalcMetadataBar("live", liveSnap.data_meta);
            return;
          }
          throw new Error("Invalid response");
        } catch (err) {
          if (err && err.name === "AbortError") return;
          isLiveBackend = false;
          updateCalcMetadataBar("demo", null, state.lang === "tr" ? "Backend çevrimdışı" : "Backend offline");
        }
      }, 350);
    }

    function recomputeAndRender(rebuildSidebarTable) {
      // Immediate responsive preview so UI never lags while live FastAPI engine computes
      if (!isLiveBackend) {
        latestSnapshot = Engine.computePortfolioSnapshot(state);
        renderAllViews(latestSnapshot, rebuildSidebarTable);
        updateCalcMetadataBar("demo");
      }
      scheduleLiveBackendFetch(rebuildSidebarTable);
    }

    // Boot in English
    applyStaticTranslations();
    recomputeAndRender(true);
  });
})();
