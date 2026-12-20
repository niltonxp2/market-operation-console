# 18: Publishing a live demo link

**What to build:** Evaluators can open the console at a public URL, and assistant answers stream token by token there just as they do locally. The assignment says a live deployed link is strongly preferred. The README currently documents only a self-hosted Node server.

**Blocked by:** 14: Running the quality gate on every push in CI

**Status:** done

- [x] Choose a host whose path to `POST /api/chat` does not buffer `text/event-stream` (a Node host such as Render, Fly.io or Railway, or Netlify/Vercel through the matching Nitro preset), and create the account and project. This needs a human with hosting credentials.
- [x] Deploy from CI on pushes to the main branch once the quality gate passes.
- [x] On the deployed URL, the first SSE token arrives before the terminal metadata event (e.g. by running the existing flush smoke test against it), and the demo journey passes.
- [x] The README links the live URL at the top and notes the hosting choice and any streaming caveats.

## Outcome

Hosted on Vercel (Hobby) at https://market-operation-console.vercel.app. Nitro detects Vercel at build time, so no config is needed. Vercel's Git integration builds every push to `main`. Deployment Checks in the Vercel project (Settings → Git, required check: the CI workflow's jobs) hold promotion to production until the quality gate passes. A human turns this on in the Vercel dashboard. `playwright.config.ts` accepts `E2E_BASE_URL` to target a deployed site without starting a local server, and `npm run test:live` runs the demo journey and the SSE flush test against the live URL. Measured with curl against the live URL: the first token arrived immediately and `done` came about 7.5s later, so the response is not buffered.
