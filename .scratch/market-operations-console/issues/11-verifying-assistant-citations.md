# 11: Verifying assistant claims from dashboard citations

**What to build:** A colleague can verify an assistant claim against the corresponding source evidence without losing the conversation or confusing interpretation with reported data.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path; 10: Answering the documented scenarios with corrected fixture figures

**Status:** done

- [x] Citations resolve to canonical market, region, product and month identifiers where applicable and expose a source-data preview (shadcn Sheet or Dialog) with focus managed and returned.
- [x] Opening a dashboard citation selects the cited scope and month, discards conflicting filters and keeps the conversation intact.
- [x] Unsupported or unresolved citation targets do not focus an unrelated dashboard scope.
- [x] Playwright asks a supported question, opens a citation, verifies the authoritative figures and URL state, and uses Back/Forward from the evidence view.

## Comments

Implemented. `resolveCitation` (`src/features/assistant/citation-target.ts`) resolves a citation only when it names a dataset month and every named id is canonical and consistent (a market fixes its region; a month alone is the portfolio). Unknown ids, mismatched market/region, missing or out-of-horizon months stay unresolved: they are listed with the reason and get no preview or dashboard link. `citationSearch` replaces month, drill path and product filter with the cited ones and keeps view, map KPI and peers.

Resolved citations open a shadcn Sheet (added through the CLI) titled with the scope and month, labeled "Reported source data", showing exact figures and the next drill level computed from the dataset. Focus moves to the title and returns to the citation on close. "Open … in the dashboard" is a normal router navigation that closes the sheet, so Back/Forward work and the conversation (React state outside the route content) is untouched. `ScopeSourceStatus` is now exported from the analyst view for reuse.

Tests: `citation-target.test.ts` (resolution, unresolved cases, every fixture citation resolves, search replacement), an `assistant-panel.test.tsx` case for unresolved citations, and `e2e/citations.spec.ts` (ask, preview figures, focus return, open in dashboard from a conflicting filter, URL, Back/Forward, product citation in analyst view).
