# 10: Answering the documented scenarios with corrected fixture figures

**What to build:** An analyst gets fixture answers to the documented scenarios that agree with the canonical dataset and never invent unsupported explanations.

**Blocked by:** 08: Streaming fixture-backed assistant answers end to end

**Status:** ready-for-agent

- [ ] The assistant supports the documented scenarios: attention markets, Germany's March dip, APAC-versus-Europe comparison and the reported portfolio forecast gap.
- [ ] Fixture answers reflect the specified May 2026 figures: $22,850,419 actual against $22,748,448 forecast (100.45% attainment, no net miss), four at-risk and two off-track markets, and Germany and the UK as the largest market-level dollar shortfalls.
- [ ] Answers acknowledge missing quarter coverage and unknown causes; unsupported dates and out-of-horizon questions do not trigger confident unrelated answers.
- [ ] Normal, low-confidence, abstention, error and long-stream demo cases are preserved, and their citations use canonical market, region, product and month identifiers.
- [ ] A test checks the corrected figures in fixture answers against values calculated from the dataset.
