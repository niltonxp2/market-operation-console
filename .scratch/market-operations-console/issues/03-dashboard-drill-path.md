# 03: Navigating, sharing and deepening a dashboard drill path

**What to build:** A user can move between portfolio, region, market and product evidence, switch to a dense analyst view, and share or revisit the same dashboard state.

**Blocked by:** 02: Opening the executive overview with portfolio metrics

**Status:** ready-for-agent

- [ ] Users can drill through portfolio → region → market → product and use breadcrumbs (shadcn Breadcrumb) to move back up.
- [ ] An analyst view presents detailed metrics and tables (shadcn Table) for the current scope, and switching executive/analyst views (shadcn ToggleGroup) preserves the selected month and drill path.
- [ ] A month selector updates every applicable metric for the selected scope.
- [ ] The URL restores validated month, view, drill path and supported filters; malformed or incompatible selections are normalized against the dataset.
- [ ] Compatible filters survive drill-down and view changes, and browser Back/Forward restores committed selections.
- [ ] Both views are responsive and fully keyboard-operable with visible focus.
- [ ] Playwright covers drilling, view switching, month change, URL restore of a malformed URL and Back/Forward.
