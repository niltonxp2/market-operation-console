# 13: Verifying and documenting the end-to-end demo journey

**What to build:** An evaluator can run the demo reproducibly and follow one documented journey across the dashboard and assistant in development and production.

**Blocked by:** 04: Exploring markets geographically; 05: Inspecting entity revenue over time; 06: Finding persistent forecast variance; 07: Comparing peer performance profiles; 09: Recovering from interrupted, failed and qualified answers; 11: Verifying assistant claims from dashboard citations; 12: Configuring browser-local market alerts

**Status:** done

- [x] One Playwright journey against the production build and real fixture endpoint drills into a market with a chart control or its equivalent, changes month, asks a supported question, opens a citation, verifies figures and URL state, and exercises Back/Forward, without browser errors.
- [x] The journey completes by keyboard alone without relying on color.
- [x] The README covers the stack rationale (linking ADR 0001), state ownership, source-data semantics, assistant limits, accessibility choices, known demo cases and development/deployment commands.

## Comments

Implemented `e2e/demo-journey.spec.ts`: from `/`, it reaches Germany in the market map's table (the map's keyboard equivalent), picks April 2026 in the Month select, types "Why did Germany dip in March?", opens the "Germany, Mar 2026 (largest dip)" citation, checks the sheet's figures and the unchanged URL, opens it in the dashboard (`?month=2026-03&region=eu&market=de`, USD 1,211,930), then steps Back twice and Forward twice checking URL and revenue each time. Every control is reached with a `tabTo` helper that presses Tab only, and activated with Enter/arrow keys; assertions use roles, names and text (status label, signed values), never color. Browser errors and failed requests fail the test. Repeated 8× without flakes.

`playwright.config.ts` accepts `E2E_TARGET=dev` to run against `vite dev`; new scripts `test:journey` and `test:journey:dev`. The journey passes on both; the other specs are tuned for the production server (several hydration-timing failures under dev), so dev mode is documented for the journey only.

README: added deployment notes, an expanded stack rationale linking ADR 0001, a state ownership table, assistant limits, an accessibility section and the step-by-step demo journey with expected figures.
