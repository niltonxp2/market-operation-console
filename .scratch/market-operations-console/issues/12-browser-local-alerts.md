# 12: Configuring browser-local market alerts

**What to build:** An analyst can apply personal growth and/or attainment criteria to the selected month and see matching markets without changing reported source status.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path

**Status:** ready-for-agent

- [ ] The analyst can enable a growth threshold, an attainment threshold, or both, in a TanStack Form + Zod form built with shadcn Field components; enabled values must be finite and at least one condition must be enabled.
- [ ] A market matches when an available selected-month KPI is strictly below its corresponding enabled threshold.
- [ ] Invalid inputs are explained inline, enabled conditions are described clearly, and alert matches use their own token and label, separate from source status.
- [ ] A saved rule persists in the browser and updates the dashboard immediately; failed saves restore the previous saved rule and report the error accessibly.
- [ ] Storage updates are serialized so overlapping saves do not leave the displayed and persisted rules out of sync.
- [ ] Vitest covers invalid inputs and optimistic rollback with a controlled storage failure.
