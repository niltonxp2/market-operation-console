# 04: Exploring markets geographically

**What to build:** An analyst can recognize geographic patterns for a selected KPI and open the same market from either a map or its equivalent table.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path

**Status:** ready-for-agent

- [ ] The choropleth distinguishes countries with actual values from non-covered countries and communicates the selected KPI with a readable legend; its colors come from the shared tokens.
- [ ] Selecting a covered country on the map or in the equivalent table opens the same market in the dashboard drill path.
- [ ] The map's country-to-market mapping covers all 13 markets in the canonical dataset, verified by a test.
- [ ] Keyboard users can access the map's data and activate the same available drill actions without relying on color.
- [ ] Playwright opens a market from the map's keyboard-accessible equivalent and verifies the resulting URL state.
