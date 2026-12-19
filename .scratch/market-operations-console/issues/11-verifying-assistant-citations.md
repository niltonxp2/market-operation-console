# 11: Verifying assistant claims from dashboard citations

**What to build:** A colleague can verify an assistant claim against the corresponding source evidence without losing the conversation or confusing interpretation with reported data.

**Blocked by:** 03: Navigating, sharing and deepening a dashboard drill path; 10: Answering the documented scenarios with corrected fixture figures

**Status:** ready-for-agent

- [ ] Citations resolve to canonical market, region, product and month identifiers where applicable and expose a source-data preview (shadcn Sheet or Dialog) with focus managed and returned.
- [ ] Opening a dashboard citation selects the cited scope and month, discards conflicting filters and keeps the conversation intact.
- [ ] Unsupported or unresolved citation targets do not focus an unrelated dashboard scope.
- [ ] Playwright asks a supported question, opens a citation, verifies the authoritative figures and URL state, and uses Back/Forward from the evidence view.
