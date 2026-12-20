# 16: Keeping the client bundle within a performance budget

**What to build:** The first load ships only what the visible view needs, and a budget check fails the build if the client JavaScript grows past an agreed size. The assignment asks how the frontend hits performance budgets (Core Web Vitals, bundle size, no jank while streaming). Today the production build emits about 1.3 MB of uncompressed client JavaScript in two chunks (`routes-*.js` ≈ 839 KB, `index-*.js` ≈ 441 KB). Recharts, the world geometry and every analyst-only card load up front, even in the executive view.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Measure the current gzip/brotli size per chunk and record the baseline in this ticket.
- [x] Split heavy, view-specific code so it loads on demand without layout shift: the map geometry and projection, Recharts charts, and analyst-only cards (heatmap, peer comparison). Each card reserves its final height and shows a Skeleton while loading.
- [x] A `check:bundle` script compares built client chunks against a documented budget and is part of `npm run verify` (and therefore CI).
- [x] Existing E2E specs stay green. Neither view shows a CLS regression and streaming stays smooth (no long tasks attributable to the split).
- [x] The README records the budget, the before/after numbers and the splitting decisions.

## Baseline (before the split)

Production build, client JavaScript in KB (gzip level 9, brotli default). Everything except `web-vitals` loaded on the first page load.

| Chunk                    | Raw    | Gzip  | Brotli | Load    |
| ------------------------ | ------ | ----- | ------ | ------- |
| `routes-*.js`            | 840.9  | 252.9 | 210.6  | initial |
| `index-*.js`             | 442.9  | 137.9 | 119.4  | initial |
| `load-errors-*.js`       | 32.9   | 13.5  | 11.9   | initial |
| `web-vitals-*.js`        | 8.0    | 3.1   | 2.8    | lazy    |
| `routes-*.js` (error)    | 0.1    | 0.1   | 0.1    | initial |
| **Total**                | 1324.8 | 407.4 | 344.7  |         |

## Result

- Initial JavaScript is now 241.1 KB gzip, down from 404.3 KB (about −40%). All client JavaScript totals 418.9 KB.
- The budget is initial ≤ 250 KB, any chunk ≤ 150 KB and total ≤ 450 KB gzip. It is enforced by `npm run check:bundle` in `npm run verify` and in CI.
- The README's "Performance budget" section has the per-chunk numbers, the splitting decisions and the CLS and long-task measurements.
