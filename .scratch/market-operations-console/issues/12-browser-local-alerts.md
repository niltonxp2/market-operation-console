# 12: Configuring browser-local market alerts

**What to build:** An analyst can apply personal growth and/or attainment criteria to the selected month and see matching markets without changing reported source status.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path

**Status:** done

- [x] The analyst can enable a growth threshold, an attainment threshold, or both, in a TanStack Form + Zod form built with shadcn Field components; enabled values must be finite and at least one condition must be enabled.
- [x] A market matches when an available selected-month KPI is strictly below its corresponding enabled threshold.
- [x] Invalid inputs are explained inline, enabled conditions are described clearly, and alert matches use their own token and label, separate from source status.
- [x] A saved rule persists in the browser and updates the dashboard immediately; failed saves restore the previous saved rule and report the error accessibly.
- [x] Storage updates are serialized so overlapping saves do not leave the displayed and persisted rules out of sync.
- [x] Vitest covers invalid inputs and optimistic rollback with a controlled storage failure.

## Comments

Implemented in `src/features/alerts/`. `alert-rule.ts` holds the Zod form schema (thresholds are free text so non-numeric and non-finite input such as `abc` or `1e999` get explained, not silently dropped), the stored-rule schema, the `localStorage` adapter behind an `AlertStorage` interface, and `alertMatches` (whole markets, selected month, strictly below, unavailable ratios never match). `use-alert-rule.ts` applies saves optimistically and chains writes through one promise queue; a failed write restores the last persisted rule unless a newer save is pending, so displayed and persisted agree once writes settle. `MarketAlerts` renders below the dashboard in both views, with an `alert-match` Badge variant distinct from source status and a destructive Alert for failed saves.

Added `@tanstack/react-form` and the shadcn `field`, `input`, `checkbox` (and its `separator` dependency) through the CLI.

Tests: `market-alerts.test.tsx` (seam agreed: the component with an injected controlled storage) covers invalid inputs, immediate matches plus persistence, rollback on a `QuotaExceededError`, and overlapping saves in both failure orders.
