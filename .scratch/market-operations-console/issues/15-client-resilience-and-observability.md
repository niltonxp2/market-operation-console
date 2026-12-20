# 15: Containing failures and observing the client in production

**What to build:** One broken visualization or assistant render no longer blanks the console, and the client reports Core Web Vitals and uncaught errors through a single, swappable reporter. The assignment's "Productionising" section asks for error boundaries, graceful degradation, RUM / web-vitals and error tracking, and for the README to point at what is wired up. Today the only boundary is the route-level `errorComponent` (`src/routes/index.tsx`), so a throw in any chart card takes down the whole dashboard and the assistant with it, and nothing reports vitals or runtime errors.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Each dashboard card (trend, map, heatmap, peer comparison, alerts) and the assistant panel sit behind their own error boundary. A failure shows a persistent, accessible shadcn Alert naming the card, with a retry that remounts it. The rest of the console and the conversation stay usable.
- [ ] A small reporter module records LCP, INP and CLS (via `web-vitals`), React render errors from the boundaries, and `window` `error` / `unhandledrejection` events. The default sink is `navigator.sendBeacon` to a stub server route that only acknowledges, falling back to `console` in development. No question text, answer text or form input is included.
- [ ] Reporting is fire-and-forget and never blocks rendering or the SSE stream.
- [ ] Vitest: a card that throws renders its fallback while a sibling card still renders, and retry recovers. The reporter receives the error without user content.
- [ ] The README states what is wired up and what a real sink (e.g. Sentry, an OpenTelemetry collector) would replace.
