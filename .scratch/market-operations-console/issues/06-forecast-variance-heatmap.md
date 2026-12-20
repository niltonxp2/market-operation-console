# 06: Finding persistent forecast variance

**What to build:** An analyst can distinguish persistent market forecast shortfalls from isolated monthly variance and open any selected observation in the dashboard.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path

**Status:** done

- [x] A markets-by-month heatmap, built as a semantic HTML table, presents calculated forecast variance with textual or other non-color cues for positive, negative, zero and unavailable readings, using the variance tokens.
- [x] Source anomaly markers remain distinguishable from calculated variance within the heatmap.
- [x] Selecting a heatmap cell sets both its market and month in the shared dashboard drill path.
- [x] The heatmap's data and cell-selection actions are accessible to keyboard and screen-reader users.
- [x] Playwright selects a cell by keyboard and verifies the market and month in the URL and dashboard.

## Comments

Implemented. The analyst view shows a "Forecast variance heatmap" card (`variance-heatmap.tsx`) after the breakdown table: a semantic shadcn Table of markets × all 24 months, plus a "Months below forecast" count per market that separates persistent shortfalls (Germany, the UK, France, Italy and Brazil are below forecast in 24 of 24 months) from isolated ones. It covers the portfolio's or region's markets. At market scope it keeps the market's region in view and outlines the selected cell. A product filter narrows every cell. `varianceHeatmapData` (`variance-heatmap-data.ts`) derives each cell through `scopeSummary`, so facts are summed before the ratio and a zero forecast is unavailable, never zero.

Cells use the variance tokens: the light pairs below 5% either side, the same pairs inverted at 5% or more (contrast unchanged), plus zero and unavailable classes. Every cell shows a signed value (`n/a` when unavailable). A nonzero value that rounds to 0.0% keeps its sign. Source anomalies are a separate flag chip in the source-anomaly token pair on the cell's corner, with a hover note. The legend lists them separately from the calculated classes, with cell counts.

Selecting a cell sets `region`, `market` and `month` together (latest month omitted) and keeps the view and product filter. The table is an ARIA grid with one roving tab stop (the selected cell, or the first market's selected month). Arrow keys, Home/End and Ctrl+Home/End move between cells and Enter selects one. Each cell link's accessible name gives the market, month, value, class, any anomaly and "selected". The selected month's column header is underlined and labelled, and the scroll container starts with the selected month in view.

`variance-heatmap-data.test.ts` covers band edges (exact zero, tiny variance, the 5% threshold, unavailable), region context at market scope with the product filter, shortfall counts, anomaly placement and a zero forecast. `e2e/variance-heatmap.spec.ts` moves through the grid with the keyboard, selects Germany, March 2026 with Enter, and checks the URL, heading, month, scope metrics, the marked cell and Back. A second test checks the legend and the anomaly cell under a product filter.
