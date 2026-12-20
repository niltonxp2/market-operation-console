# 05: Inspecting entity revenue over time

**What to build:** An analyst can understand an entity's revenue trajectory and place the selected month's result in the context of its full history.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path

**Status:** done

- [x] The trend from the executive overview is extended, not duplicated, to plot actual, forecast and prior-year revenue for the selected entity across the available history.
- [x] Changing the selected month updates applicable measures and comparisons and marks that month on the full trend without hiding the remaining history.
- [x] Revenue remains in source USD, with locale-sensitive dates and measures and stable month labels.
- [x] Chart data and available drill actions have accessible names, descriptions and keyboard alternatives (Recharts accessibility layer plus a tabular equivalent); series are distinguishable without color.
- [x] Playwright changes the month and verifies the marked point and updated measures.

## Comments

Implemented. The executive overview's trend moved into a shared `RevenueTrendCard` (`revenue-trend-card.tsx`) that both views render for the current scope, so there is one trend, not two. It plots actual, forecast and prior-year revenue for all 24 months and marks the selected month with a solid vertical line, a ringed point on the actual line and a "Selected: Mar 26" label placed on whichever side has room. A "Selected point" summary lists that month's actual, forecast and prior-year revenue with the calculated variance and growth. Source anomalies stay as dashed lines and the footer list.

Clicking a chart point selects its month (same URL change as the Month select). The keyboard and screen-reader alternative is the "Monthly history" table inside a shadcn Collapsible (added through the CLI). It lists every month with exact values and ratios, marks the selected month with `aria-current="date"`, and links each other month to select it. The table moved out of `analyst-view.tsx` into `monthly-history-table.tsx`. It starts open in the analyst view at product scope, where there is no breakdown table, and collapsed elsewhere. Series differ by line style as well as color. Chart animation now respects `prefers-reduced-motion`, and the server renders without animation.

`monthSearch` (`dashboard-search.ts`) omits the latest month from the URL for both the Month select and the trend. `e2e/entity-revenue-trend.spec.ts` changes the month and checks the marker label, the ringed point, the chart description, the updated measures and the marked table row. It also selects a month from the table with the keyboard and by clicking a chart point.
