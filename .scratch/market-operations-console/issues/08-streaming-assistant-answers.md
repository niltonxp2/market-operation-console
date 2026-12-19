# 08: Streaming fixture-backed assistant answers end to end

**What to build:** An analyst can ask an example question and watch a clearly labeled demo assistant stream an answer from the typed fixture route, in development and in production.

**Blocked by:** 01: Serving a verified console foundation over the validated dataset

**Status:** ready-for-agent

- [ ] A typed `POST /api/chat` adapts the starter fixture service to the existing SSE token, terminal metadata and error contract; it stops generation on client disconnect and does not log question text.
- [ ] The assistant offers example questions, shows an immediate waiting state and renders streamed text progressively with exact token text preserved.
- [ ] The stream parser validates frames incrementally and handles frames split across chunks; only final metadata marks an answer complete and supplies its confidence and citations.
- [ ] Progress and completion are announced accessibly without announcing every token.
- [ ] Assistant output sits on the assistant interpretation surface, visually and structurally separate from authoritative dashboard data.
- [ ] A production smoke test confirms an initial SSE token arrives before terminal metadata without response buffering.
