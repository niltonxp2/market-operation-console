# 18: Publishing a live demo link

**What to build:** Evaluators can open the console at a public URL, and assistant answers stream token by token there just as they do locally. The assignment says a live deployed link is strongly preferred. The README currently documents only a self-hosted Node server.

**Blocked by:** 14: Running the quality gate on every push in CI

**Status:** ready-for-human

- [ ] Choose a host whose path to `POST /api/chat` does not buffer `text/event-stream` (a Node host such as Render, Fly.io or Railway, or Netlify/Vercel through the matching Nitro preset), and create the account and project. This needs a human with hosting credentials.
- [ ] Deploy from CI on pushes to the main branch once the quality gate passes.
- [ ] On the deployed URL, the first SSE token arrives before the terminal metadata event (e.g. by running the existing flush smoke test against it), and the demo journey passes.
- [ ] The README links the live URL at the top and notes the hosting choice and any streaming caveats.
