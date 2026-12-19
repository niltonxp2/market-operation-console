# 03: Navigating, sharing and deepening a dashboard drill path

**What to build:** A user can move between portfolio, region, market and product evidence, switch to a dense analyst view, and share or revisit the same dashboard state.

**Blocked by:** 02: Opening the executive overview with portfolio metrics

**Status:** done

- [x] Users can drill through portfolio → region → market → product and use breadcrumbs (shadcn Breadcrumb) to move back up.
- [x] An analyst view presents detailed metrics and tables (shadcn Table) for the current scope, and switching executive/analyst views (shadcn ToggleGroup) preserves the selected month and drill path.
- [x] A month selector updates every applicable metric for the selected scope.
- [x] The URL restores validated month, view, drill path and supported filters; malformed or incompatible selections are normalized against the dataset.
- [x] Compatible filters survive drill-down and view changes, and browser Back/Forward restores committed selections.
- [x] Both views are responsive and fully keyboard-operable with visible focus.
- [x] Playwright covers drilling, view switching, month change, URL restore of a malformed URL and Back/Forward.

## Comments

Implemented. URL state (`month`, `view`, `region`, `market`, `product`) is shape-checked by the `/` route's `validateSearch`. `normalizeDashboardSearch` (`src/features/dashboard/dashboard-search.ts`) then normalizes it against the dataset; the page renders the normalized state and replaces the URL to match. The supported filter is the product: it narrows portfolio and region scopes, becomes the deepest drill level inside a market, and survives drill-down, view and month changes. Breadcrumbs move back up and clear the levels below them.

Metrics now work on any `Scope`: `scopeSummary`, `scopeBreakdown`, `scopeTrend` and scoped `topMovers` all sum facts before deriving ratios. Source status is never attributed to a product slice. The executive overview is scope-aware, so its card titles are now scope-neutral ("Revenue") and the heading names the scope. The analyst view (`analyst-view.tsx`) shows exact scope metrics plus a shadcn Table of the next drill level, or a monthly history at the product level.

Added shadcn Breadcrumb, Table, ToggleGroup and Select through the CLI. `BreadcrumbLink` gained the shared focus-visible ring. Drill links use exact active matching so ancestor crumbs are not announced as the current page.
