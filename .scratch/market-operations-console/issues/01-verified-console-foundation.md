# 01: Serving a verified console foundation over the validated dataset

**What to build:** An evaluator can start the console in development or production and see the latest month and portfolio revenue read through the typed data boundary, on a themed shell with every quality check already in place.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] The app runs on the specified stack in development and as a Node/Nitro production build; lint, formatting, type checking and the production build pass and stay green for every later ticket.
- [x] shadcn/ui is initialized on the Radix base with Tailwind CSS v4 and CSS-variable tokens (ADR 0001), including the domain tokens for source status, calculated variance, alert match, source anomaly, assistant interpretation and the chart palette, with WCAG AA contrast for each pair.
- [x] The typed data boundary validates the snapshot and its references, rejects invalid references rather than presenting plausible but incorrect figures, and the route loader serves the validated data.
- [x] The shell shows the latest available month and portfolio revenue in source USD with locale-sensitive formatting and stable month labels.
- [x] Vitest covers data-boundary rejection of invalid references, and a Playwright smoke test loads the page without browser errors.

## Comments

Implemented. The typed boundary lives in `src/market-data/` (Zod shape + reference, uniqueness, chronology and fact-table completeness checks); the `/` loader calls the `getConsoleData` server function. `npm run verify` runs lint, format, typecheck, the WCAG token contrast check, Vitest, the Nitro build and the Playwright smoke tests against the production server.
