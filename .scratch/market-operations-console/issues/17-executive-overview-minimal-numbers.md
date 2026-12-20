# 17: Keeping the executive overview to health and top risks

**What to build:** The executive view reads as "health and top risks, minimal numbers", as the assignment describes, while the analyst view keeps the dense tables. Browser testing on the production build showed the executive overview rendering the map's full 13-row data table with exact USD values, plus the full alert-match table, always expanded. That is analyst-level density on the executive surface.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

- [ ] In the executive view, the map's tabular equivalent is collapsed behind a disclosure (like the trend's "Show monthly data table"). It stays keyboard reachable and announced, so the map's accessible alternative is still one action away.
- [ ] The executive view summarizes alert matches (count plus market names) instead of the full table. The analyst view is unchanged.
- [ ] Executive figures stay compact (e.g. USD 22.9M), with exact values available in supporting text or the disclosure.
- [ ] Existing map and alert E2E specs are updated to open the disclosure where needed. A test covers the collapsed executive table being reachable by keyboard.

Triage note: this is a product judgment on how much density the executive view should carry. Confirm before an agent picks it up.
