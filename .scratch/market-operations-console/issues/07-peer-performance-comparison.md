# 07: Comparing peer performance profiles

**What to build:** An analyst can compare multiple peer markets or regions, share that comparison, and understand both their relative profiles and the exact underlying KPI values.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path

**Status:** done

- [x] The analyst can choose multiple markets or regions and compare them on a radar chart using the same selected month and supported metrics.
- [x] The peer set is part of the validated, shareable URL state; unknown or incompatible peers are normalized away.
- [x] The chart provides labeled scales and exact values for each compared metric so normalized distances are not mistaken for raw values.
- [x] Unavailable measures are identified rather than displayed as zero.
- [x] The comparison is navigable and understandable without relying on color alone.
- [x] Playwright restores a comparison from a shared URL and verifies the exact values shown.

## Comments

Implemented. The analyst view ends with a "Peer comparison" card (`peer-comparison.tsx`). A "Compare" toggle picks markets or regions, and a toggle button per peer (up to five, one per chart color) adds or removes it. Every change commits a history entry. Every peer uses the selected month and product filter. `peerComparison` (`peer-comparison-data.ts`) derives revenue, units, growth and attainment through `scopeSummary` (facts summed before ratios) and reads market share through `marketSourceSnapshot`.

The `peers` URL param holds comma-separated ids. `parsePeers` (`dashboard-search.ts`) lets the first known id set the kind and drops unknown ids, ids of the other kind, repeats and ids past five. It then stores the set in dataset order so each set has one URL. Drill links, breadcrumbs, month and view changes keep the param.

Each radar axis has its own scale covering every peer and a reference point (zero, or 100% for attainment), rounded to readable bounds by `niceDomain`. The chart labels each axis with its centre and outer-ring values. An exact-values table lists every measure per peer with that axis scale, and its peer headers open the peer on the drill path. A measure unavailable for any peer is left off the radar rather than plotted as zero. In practice that is share for regions, historical months and product filters. The chart note names the measure, and the table shows "Unavailable" with the reason. Peers differ by line style (solid, dashed, dotted, dash-dot, long dash) as well as color. The legend, picker buttons and table headers repeat the line sample, and the legend names the style for screen readers.

`usePrefersReducedMotion` moved to its own file so both charts share it, and `formatNumber` gained a `compact` option for the units scale.

`dashboard-search.test.ts` covers peer normalization. `peer-comparison-data.test.ts` covers values, share availability (historical, product slice, regions), the product filter and domain edges, including equal values, which used to give a zero-width axis. `e2e/peer-comparison.spec.ts` restores `?view=analyst&month=2026-03&peers=jp,fr,de` and checks the canonical URL, the legend and every exact value and scale in the table. A second test normalizes a mixed and unknown peer set, adds a region with the keyboard and checks that Back restores the previous set.

