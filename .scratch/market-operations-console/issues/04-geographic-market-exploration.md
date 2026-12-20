# 04: Exploring markets geographically

**What to build:** An analyst can recognize geographic patterns for a selected KPI and open the same market from either a map or its equivalent table.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path

**Status:** done

- [x] The choropleth distinguishes countries with actual values from non-covered countries and communicates the selected KPI with a readable legend; its colors come from the shared tokens.
- [x] Selecting a covered country on the map or in the equivalent table opens the same market in the dashboard drill path.
- [x] The map's country-to-market mapping covers all 13 markets in the canonical dataset, verified by a test.
- [x] Keyboard users can access the map's data and activate the same available drill actions without relying on color.
- [x] Playwright opens a market from the map's keyboard-accessible equivalent and verifies the resulting URL state.

## Comments

Implemented. At portfolio and region scope, both views show a "Market map" card (`market-map.tsx`): an SVG choropleth of Natural Earth 1:110m countries (bundled via `world-atlas`, projected with `d3-geo`), a legend that names every class with its market count, and an equivalent shadcn Table whose drill links open the same market as clicking the country. The KPI (revenue, growth vs prior year, forecast attainment) is a shadcn ToggleGroup stored in a new `kpi` URL param (revenue is the default and is omitted). It respects the selected month and product filter.

`marketMapData` (`market-map-data.ts`) sums facts per market through `scopeSummary` and classes them: five equal revenue classes from zero, or five classes around zero growth / 100% attainment (attainment is classed by variance so "exactly on forecast" is exact). An unavailable ratio is hatched and labelled, never classed as zero. Non-covered countries are plain light grey; at region scope, other regions' markets are dashed mid-grey and labelled as not compared. Map colors are new `--map-*` tokens in `styles.css`; `check:contrast` requires the covered-country outline to reach 3:1 on every fill.

`market-map-geometry.test.ts` verifies that all 13 markets join to their own country. `e2e/market-map.spec.ts` opens Germany from the table with the keyboard and checks the URL, changes the KPI with the keyboard, and clicks a country on the map.

Also fixed a pre-existing hydration mismatch that the new browser-error check caught: compact currency (e.g. "USD 405K") rendered as "USD 405.0K" in Node's ICU but not in Chrome's, on market and non-latest-month pages. `formatCurrency` now sets `minimumFractionDigits: 0`.

