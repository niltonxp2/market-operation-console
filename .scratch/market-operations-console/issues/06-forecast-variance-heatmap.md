# 06: Finding persistent forecast variance

**What to build:** An analyst can distinguish persistent market forecast shortfalls from isolated monthly variance and open any selected observation in the dashboard.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path

**Status:** ready-for-agent

- [ ] A markets-by-month heatmap, built as a semantic HTML table, presents calculated forecast variance with textual or other non-color cues for positive, negative, zero and unavailable readings, using the variance tokens.
- [ ] Source anomaly markers remain distinguishable from calculated variance within the heatmap.
- [ ] Selecting a heatmap cell sets both its market and month in the shared dashboard drill path.
- [ ] The heatmap's data and cell-selection actions are accessible to keyboard and screen-reader users.
- [ ] Playwright selects a cell by keyboard and verifies the market and month in the URL and dashboard.
