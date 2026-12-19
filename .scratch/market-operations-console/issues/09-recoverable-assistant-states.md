# 09: Recovering from interrupted, failed and qualified answers

**What to build:** An analyst can interrupt or recover from a broken answer and understand when an answer is uncertain or declined.

**Blocked by:** 08: Streaming fixture-backed assistant answers end to end

**Status:** ready-for-agent

- [ ] Users can stop generation and see the incomplete text visibly marked as partial.
- [ ] Terminal errors and premature EOF produce a clear failure state with a retry action; failures are shown persistently, not only as transient toasts.
- [ ] Low confidence and abstention are explained in plain language.
- [ ] Vitest with a controlled fetch response covers split frames, low confidence, abstention, stop, terminal error and premature EOF, asserting what is rendered.
