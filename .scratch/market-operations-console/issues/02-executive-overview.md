# 02: Opening the executive overview with portfolio metrics

**What to build:** An executive can open the console on the latest month and quickly assess portfolio health.

**Blocked by:** 01: Serving a verified console foundation over the validated dataset

**Status:** done

- [x] The overview opens on the latest available month and presents portfolio revenue, growth, forecast attainment, a trend, top movers, and separate at-risk and off-track counts.
- [x] Aggregates sum source facts before deriving ratios; zero denominators are unavailable, source status and calculated attainment remain distinct, and historical status/share are not presented as current facts.
- [x] Source anomaly markers, calculated variance and unavailable values are distinguishable by text or icon as well as by token color.
- [x] Summary figures use compact locale-sensitive numbers in source USD; the trend is built on the shadcn Chart container over Recharts so later tickets can extend it.
- [x] The layout is responsive, and status and metric indicators use shadcn primitives (for example Badge and Card variants) rather than ad-hoc colors.
- [x] Vitest covers aggregate ratios, zero denominators and the historical status/share restriction; Playwright verifies the rendered May 2026 portfolio figures.

## Comments

Implemented. Metrics live in `src/market-data/metrics.ts`: `portfolioSummary` sums facts before deriving growth, attainment and variance (`null` = unavailable on a zero denominator); source status counts and per-market status/share are a `SourceFact` that is only available for the latest month; `topMovers` ranks markets by calculated YoY growth with gains and declines kept apart. The overview (`src/features/dashboard/executive-overview.tsx`) composes Card and domain Badge variants (status, variance, unavailable, source anomaly — each with an icon and text), and the trend is `RevenueTrendChart` on the shadcn Chart container over Recharts 3 (added `react-is`, a Recharts peer dependency). ESLint rules that flag generated `chart.tsx` code are relaxed for `src/components/ui/**` to keep primitives CLI-compatible.
