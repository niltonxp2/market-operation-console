# 13: Verifying and documenting the end-to-end demo journey

**What to build:** An evaluator can run the demo reproducibly and follow one documented journey across the dashboard and assistant in development and production.

**Blocked by:** 04: Exploring markets geographically; 05: Inspecting entity revenue over time; 06: Finding persistent forecast variance; 07: Comparing peer performance profiles; 09: Recovering from interrupted, failed and qualified answers; 11: Verifying assistant claims from dashboard citations; 12: Configuring browser-local market alerts

**Status:** ready-for-agent

- [ ] One Playwright journey against the production build and real fixture endpoint drills into a market with a chart control or its equivalent, changes month, asks a supported question, opens a citation, verifies figures and URL state, and exercises Back/Forward, without browser errors.
- [ ] The journey completes by keyboard alone without relying on color.
- [ ] The README covers the stack rationale (linking ADR 0001), state ownership, source-data semantics, assistant limits, accessibility choices, known demo cases and development/deployment commands.
