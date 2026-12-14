# ThetaPane Terminal (`terminal test`) — Permanent Architecture & Art-Direction Rules

Adapted from the PRISM engineering & art-direction specification, stripped of all CMS/WordPress overhead for a pure, zero-dependency quantitative web application (`terminal.thetapane.com`).

## 1. Non-Negotiable Frontend Architecture Rules
- **Zero Framework Bloat**: Pure semantic HTML5, scoped CSS, and vanilla JavaScript. Do not install React, Next.js, Tailwind, shadcn, or external charting libraries.
- **Separation of Content & Decorative Canvas**:
  - Visual enhancements (such as the WebGL Glass Prism dispersion stage) must read their text directly from the rendered semantic HTML heading (`<h1>`) rather than maintaining duplicate hardcoded strings in JavaScript.
  - Keep real semantic headings (`<h1>`–`<h3>`), tables, and controls accessible to screen readers and keyboard navigation at all times.
  - Decorative canvases must never intercept pointer clicks or text selection (`pointer-events: none`) and must degrade cleanly to a complete, readable HTML fallback if WebGL is unavailable.
- **Honest Preview & State Discipline**:
  - Never simulate fake backend network successes or claim live market feeds when running client-side preview math. Clearly label the calculation layer as an illustrative client-side preview synchronized with the upcoming FastAPI schema.
- **100% Portability**:
  - Zero `localhost` URLs, zero absolute filesystem paths, and zero external asset dependencies outside standard web fonts (with system fallbacks). The folder must deploy as-is to any static host or Cloudflare Pages.
- **Accessibility & Motion Restraint**:
  - Honour `prefers-reduced-motion: reduce` across WebGL, scroll reveals, and transitions.
  - Maintain WCAG-compliant contrast in both the primary **Light-First** palette and optional **Dark Mode**.

## 2. Art-Direction & Anti-"AI-Slop" Refinement Rules
1. **Light-First Spacious Foundation**: Establish a bright, high-clarity `#ffffff` surface with restrained hairline dividers (`#e5e9f0`), fine dotted-grid optics in the hero stage, and selective high-signal semantic color (`#2563eb` cobalt, `#059669` emerald, `#e11d48` crimson).
2. **Eliminate Repetitive Eyebrow Labels**: Do not place small uppercase pill badges above every section heading. Let typographic scale, alignment shifts, and whitespace establish hierarchy.
3. **Restrained Corner Radii & Zero Nested Boxes**: Avoid box-inside-box-inside-box layouts and large rounded cards. Use sharp `6px` radii on functional frames, open borderless tables, and `1px` hairline ledgers. Reserve pill radii strictly for primary top-level actions.
4. **No Decorative Gradients, Neon Glows, or Soft Drop-Shadow Clutter**: Remove glowing status dots, card background gradients, and colored blurs behind metrics. Use flat, matte surfaces (including flat matte pastel panels `( 001 )`–`( 003 )` for the tri-model FRTB VaR/ES engine).
5. **Deliberate Compositional Variety Across Chapters**:
   - *Hero & Desk*: Centred Glass Prism refraction flowing directly into the framed Multi-Asset Portfolio Desk (`Ticker + Weight %`).
   - *Volatility & Correlation*: Left-aligned heading, horizontal hairline KPI ledger, and open frameless vector canvases alongside the correlation matrix.
   - *FRTB 99% VaR & 97.5% ES*: Three soft-contrasting numbered pastel panels `( 001 )`–`( 003 )` (Historical, Parametric, Monte Carlo) + open tail-density curve.
   - *Backtesting (Kupiec, Christoffersen, Basel)*: Full-bleed subtle architectural band (`#fafbfd`) with a flat matte Basel Traffic Light, 250-day breach plot, and hypothesis-test ledger.
   - *Risk Attribution (Component VaR)*: Asymmetric editorial layout with oversized background index numeral, vertical rail, and live natural-language risk concentration statement.
   - *Stress Testing*: Two-column interactive factor workbench (2008, Mar 2020, 2022 Rate Shock & Custom User Scenario).
   - *Methodology & Motion Footer*: Asymmetric Swiss-grid specification (formulas, assumptions, real-world breakdown modes, data sources) concluding with a restrained scroll-revealed oversized `THETAPANE` wordmark.
