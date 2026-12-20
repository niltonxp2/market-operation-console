# 16: Keeping the client bundle within a performance budget

**What to build:** The first load ships only what the visible view needs, and a budget check fails the build if the client JavaScript grows past an agreed size. The assignment asks how the frontend hits performance budgets (Core Web Vitals, bundle size, no jank while streaming). Today the production build emits about 1.3 MB of uncompressed client JavaScript in two chunks (`routes-*.js` ≈ 839 KB, `index-*.js` ≈ 441 KB). Recharts, the world geometry and every analyst-only card load up front, even in the executive view.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Measure the current gzip/brotli size per chunk and record the baseline in this ticket.
- [ ] Split heavy, view-specific code so it loads on demand without layout shift: the map geometry and projection, Recharts charts, and analyst-only cards (heatmap, peer comparison). Each card reserves its final height and shows a Skeleton while loading.
- [ ] A `check:bundle` script compares built client chunks against a documented budget and is part of `npm run verify` (and therefore CI).
- [ ] Existing E2E specs stay green. Neither view shows a CLS regression and streaming stays smooth (no long tasks attributable to the split).
- [ ] The README records the budget, the before/after numbers and the splitting decisions.
