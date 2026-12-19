# 02: Opening the executive overview with portfolio metrics

**What to build:** An executive can open the console on the latest month and quickly assess portfolio health.

**Blocked by:** 01: Serving a verified console foundation over the validated dataset

**Status:** ready-for-agent

- [ ] The overview opens on the latest available month and presents portfolio revenue, growth, forecast attainment, a trend, top movers, and separate at-risk and off-track counts.
- [ ] Aggregates sum source facts before deriving ratios; zero denominators are unavailable, source status and calculated attainment remain distinct, and historical status/share are not presented as current facts.
- [ ] Source anomaly markers, calculated variance and unavailable values are distinguishable by text or icon as well as by token color.
- [ ] Summary figures use compact locale-sensitive numbers in source USD; the trend is built on the shadcn Chart container over Recharts so later tickets can extend it.
- [ ] The layout is responsive, and status and metric indicators use shadcn primitives (for example Badge and Card variants) rather than ad-hoc colors.
- [ ] Vitest covers aggregate ratios, zero denominators and the historical status/share restriction; Playwright verifies the rendered May 2026 portfolio figures.
