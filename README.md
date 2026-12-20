# Market Operations Console

**Live demo:** https://market-operation-console.vercel.app

A front-end console over the canonical starter dataset in [`frontend-assignment-starter-pack/`](./frontend-assignment-starter-pack/README.md). See the [screenshots and video walkthrough](#screenshots).

**Contents:** [Quick setup](#quick-setup) · [Architecture overview](#architecture-overview) · [Productionising](#productionising) · [Front-end approach & decisions](#front-end-approach--decisions) · [Accessibility](#accessibility) · [Testing](#testing) · [Key technical decisions](#key-technical-decisions) · [Engineering standards](#engineering-standards) · [How I used AI tools](#how-i-used-ai-tools) · [What I'd do differently with more time](#what-id-do-differently-with-more-time) · [Screenshots](#screenshots)

## Quick setup

Requires Node 22+ and npm.

```sh
npm ci
npm run dev        # http://localhost:3000
```

For the production build: `npm run build && npm start`.

### Commands

| Command                    | What it does                                                                     |
| -------------------------- | -------------------------------------------------------------------------------- |
| `npm ci`                   | Install the locked dependencies                                                  |
| `npm run dev`              | Development server on http://localhost:3000                                      |
| `npm run build`            | Node/Nitro production build into `.output/`                                      |
| `npm start`                | Serve the production build (`PORT` defaults to 3000)                             |
| `npm run lint`             | ESLint (TypeScript and React Hooks rules)                                        |
| `npm run format:check`     | Prettier check (`npm run format` to write)                                       |
| `npm run typecheck`        | Strict TypeScript                                                                |
| `npm run check:contrast`   | WCAG AA contrast check for every theme token pair                                |
| `npm test`                 | Vitest unit tests                                                                |
| `npm run check:bundle`     | Client JavaScript size per chunk against the [budget](#performance-budget)       |
| `npm run test:e2e`         | Playwright smoke tests against the production server (run `npm run build` first) |
| `npm run test:journey`     | Only the [demo journey](#demo-journey), against the production server            |
| `npm run test:journey:dev` | The demo journey against the Vite dev server                                     |
| `npm run test:live`        | The demo journey and SSE flush test against the [live demo](#deployment)         |
| `npm run verify`           | All of the above in order                                                        |

The [CI workflow](.github/workflows/ci.yml) runs the same gate on every push and pull request on Node 22: lint, format check, typecheck, contrast check and Vitest first, then the production build, the [bundle budget check](#performance-budget) and the Playwright suite against the production server with `CI=true`. When it fails, the Playwright HTML report and traces are uploaded as the `playwright-report` artifact.

Run `npx playwright install chromium` once before the first end-to-end run. Playwright starts its own server on port 4173 (`npm start`, or `vite dev` when `E2E_TARGET=dev`) and reuses one already listening there outside CI, so stop any stale server on that port before a run. The other end-to-end specs are tuned for the production server.

### Deployment

`npm ci && npm run build` produces a self-contained Node server in `.output/`. Run it with `node .output/server/index.mjs` (or `npm start`) on Node 22+, setting `PORT` as needed. It needs no database, environment secrets or network access: the starter dataset and assistant fixtures are bundled, and `POST /api/chat` streams from the same process. Any reverse proxy in front of it must not buffer `text/event-stream` responses, or answers arrive all at once.

The [live demo](https://market-operation-console.vercel.app) is hosted on Vercel's free Hobby plan. Nitro detects Vercel at build time and emits its output format instead of `.output/server`, so the pages and `POST /api/chat` run as Vercel functions. No config file is needed. Vercel streams function responses, so answers arrive token by token as they do locally. Vercel builds every push to `main` from Git, and its Deployment Checks hold promotion to production until the [CI workflow](.github/workflows/ci.yml) passes. Pull requests get preview URLs.

`npm run test:live` runs the demo journey and the SSE flush test against the live URL (set `E2E_BASE_URL` to target a preview deployment instead). Use it after a deploy to confirm the first token arrives before the terminal metadata event. On the Hobby plan, a function that has been idle can take a moment to start, so the first request after a quiet spell is slower.

## Architecture overview

```mermaid
flowchart LR
  subgraph Server["Server (TanStack Start on Nitro)"]
    data[("data.json")] --> validate["parseDataset<br/>(Zod + reference checks)"]
    validate --> loader["getConsoleData<br/>server function"]
    fixtures[("fixtures.json")] --> chat["POST /api/chat<br/>SSE fixture service"]
    telemetry["POST /api/telemetry<br/>(stub, 204)"]
  end
  subgraph Client["Browser"]
    url["URL search params<br/>(month, view, drill path,<br/>product, KPI, peers)"]
    route["/ route<br/>validateSearch + loader"]
    shell["ConsoleShell"]
    dash["Dashboard (main)<br/>executive / analyst views"]
    assistant["Demo assistant (aside)<br/>React state"]
    alerts["Market alerts<br/>localStorage"]
    reporter["Telemetry reporter"]
  end
  loader -- "validated dataset + locale (SSR)" --> route
  url <--> route
  route --> shell
  shell --> dash
  shell --> assistant
  shell --> alerts
  assistant -- "question" --> chat
  chat -- "token… then done or error" --> assistant
  assistant -- "citation link" --> url
  reporter -. "sendBeacon" .-> telemetry
```

**Component architecture.** Routing is thin: [`src/routes/index.tsx`](./src/routes/index.tsx) validates the search params, loads the data and hands it to [`ConsoleShell`](./src/features/dashboard/console-shell.tsx). Code is grouped by feature, with each feature's components, hooks, pure data helpers and tests side by side:

- [`src/market-data/`](./src/market-data/): the server-side dataset boundary, metric calculations (`scopeSummary`, `scopeBreakdown`, `topMovers`) and locale formatting. Every figure on screen comes from here.
- [`src/features/dashboard/`](./src/features/dashboard/): the URL state hook, the executive and analyst views, and one module per card. Each chart has a pure `*-data.ts` module (tested on its own) and a component that renders it.
- [`src/features/assistant/`](./src/features/assistant/): the stream contract, SSE parser, client stream, fixture service behind `/api/chat`, citation resolver and the panel.
- [`src/features/alerts/`](./src/features/alerts/): the alert rule schema, its storage hook and the form.
- [`src/components/ui/`](./src/components/ui/): shadcn primitives as owned code; feature code composes them and never forks them. [`SectionBoundary`](./src/components/section-boundary.tsx) wraps each card.

**Data flow.** The server validates the dataset once per process and the route loader returns it with the viewer's locale, so the first HTML already holds real figures. The dashboard derives everything from the dataset and the normalized URL state; selecting anything (a map country, a heatmap cell, a breadcrumb, a citation link) is a navigation that updates the URL, and every card re-derives from it. The assistant streams from `/api/chat` into React state beside the route, so navigation never resets the conversation.

### Stack

React 19 with React Compiler, TanStack Start and Router on Vite, strict TypeScript, Nitro for the Node production server, Zod at the data boundary, Recharts for the trend and radar, D3 geo for the map, and shadcn/ui on Radix with Tailwind CSS v4.

- **TanStack Start and Router**: server-side rendering and a server-only data loader keep the raw dataset off the client, a server route hosts the streaming assistant endpoint in the same app, and typed, validated search params make the URL the dashboard's state.
- **Zod**: schemas validate the dataset, the URL shape, the chat request and stream frames, the fixtures and the alert form, so untrusted input is checked where it enters.
- **shadcn/ui on Radix with Tailwind tokens**: accessible primitives as owned code, themed through semantic CSS variables that carry the domain tokens. See [ADR 0001](./docs/adr/0001-shadcn-ui-on-radix-with-tailwind-tokens.md) for the options considered.
- **Recharts and D3 geo**: Recharts (also behind shadcn's Chart component) covers the line and radar charts with a keyboard accessibility layer; the choropleth is a plain SVG projected with D3 geo, so it needs no map tiles or API key.

### State ownership

Each piece of state has one owner, chosen by who should see it and how long it should last:

| State                                                  | Owner                                | Lifetime and sharing                                                                        |
| ------------------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------- |
| Dataset and assistant fixtures                         | Server (route loader, `/api/chat`)   | Immutable for the process; validated once, never sent raw                                   |
| Month, view, drill path, product, map KPI, peer set    | URL search params                    | Shareable links; Back/Forward step through committed selections ([below](#dashboard-state)) |
| Assistant conversation, streaming status, open preview | React state beside the route content | This tab only; survives dashboard navigation, cleared on reload                             |
| Market alert rule                                      | Browser `localStorage`               | This browser only; never sent to the server ([below](#market-alerts))                       |
| Transient UI (open selects, collapsed tables, drafts)  | Component state                      | Not persisted                                                                               |

Figures on screen are always derived from the dataset and the URL state, never from assistant text or alert rules.

## Source data

The starter dataset is read only on the server, through a typed boundary ([`src/market-data/`](./src/market-data/)). It is validated once per process: shape, unique identifiers, chronological months, a latest month that is the final month, references from markets, anomalies and fact rows to known regions, markets, products and months, and exactly one fact row per market × product × month. If any check fails, the console withholds figures and shows an error rather than presenting plausible but incorrect numbers. The route loader serves only validated data.

Figures stay in source USD and are never converted. Numbers and month labels are formatted for the locale requested by the browser's `Accept-Language` header; month labels are computed in UTC so they do not shift with the viewer's time zone.

## Dashboard state

Shareable dashboard state lives in the URL, so a copied link restores the same evidence and browser Back/Forward steps through committed selections:

| Param     | Meaning                                                                      | Default            |
| --------- | ---------------------------------------------------------------------------- | ------------------ |
| `month`   | Selected `YYYY-MM` month                                                     | Latest month       |
| `view`    | `analyst` for the dense view                                                 | Executive overview |
| `region`  | Drill path: region                                                           | Portfolio          |
| `market`  | Drill path: market (its region is always set to match)                       | —                  |
| `product` | Product filter; within a market it is the deepest drill level (product view) | All products       |
| `kpi`     | Market map KPI: `growth` (vs prior year) or `attainment` (vs forecast)       | Revenue            |
| `peers`   | Peer comparison: comma-separated market ids or region ids, up to 5           | No peers           |

The route checks only the parameter shapes. The dashboard then normalizes them against the dataset ([`dashboard-search.ts`](./src/features/dashboard/dashboard-search.ts)): unknown, malformed or out-of-horizon values are dropped, an incompatible region is replaced by the market's own, defaults are omitted, and the URL is replaced with the normalized form. Drilling down, and changing the view or month, keep the other selections. A breadcrumb moves back up and clears the levels below it, including the product.

A peer set holds markets or regions, never both: the first known id sets the kind, and unknown ids, ids of the other kind, repeats and ids beyond five are dropped. Peers are stored in dataset order so each set has one URL.

Source status and share are shown only for whole markets in the latest month, never for historical months or product slices.

## Revenue trend

Both views show one revenue trend card for the current scope ([`revenue-trend-card.tsx`](./src/features/dashboard/revenue-trend-card.tsx)): actual, forecast and prior-year revenue across every available month, with source anomalies marked by dashed lines naming the market. The selected month is marked on the full history (a solid vertical line, a ringed point on the actual line and a "Selected" label) rather than cropping it, and the card lists that month's actual, forecast and prior-year revenue with the calculated variance and growth.

- Series differ by line style (actual solid, forecast dashed, prior year dotted) as well as color, and the chart has an accessible name and description. The Recharts accessibility layer lets keyboard users step through points and read the tooltip.
- Clicking a point selects its month. The "Monthly history" table in the card is the tabular equivalent: every month with exact values and calculated ratios, the selected month marked, and a link on each other month that selects it. It starts collapsed, except in the analyst view at product scope, which has no breakdown table.
- Chart animation is off when the browser asks for reduced motion.

## Market map

At portfolio and region scope, both views show a choropleth of the selected KPI for every market in scope, for the selected month and product filter ([`market-map.tsx`](./src/features/dashboard/market-map.tsx)). Country outlines are the Natural Earth 1:110m admin-0 countries (public domain), bundled locally through the [`world-atlas`](https://github.com/topojson/world-atlas) package (ISC) and projected with D3 geo (Equal Earth). Markets join to countries by ISO 3166-1 code; a unit test checks that all 13 markets resolve to their own country.

- Revenue uses five equal classes from zero; growth and attainment use five classes around zero growth and 100% attainment (more than 5% either side, up to 5%, and exactly zero). A KPI with a zero denominator is hatched and labelled unavailable, never placed in a zero class.
- Covered countries have a dark outline; countries the dataset does not cover are plain light grey with a light outline, so missing data never reads as a low value. At region scope, markets in other regions are mid-grey with a dashed outline and are not compared.
- The legend names every class with its market count, and each country has a hover title. The table under the map is the keyboard and screen-reader equivalent: it lists each market's exact value and class name, and its links open the same market as clicking the country (the map itself is a single image to assistive technology).

## Forecast variance heatmap

The analyst view shows a markets × months table of calculated forecast variance, (actual − forecast) / forecast, for every month ([`variance-heatmap.tsx`](./src/features/dashboard/variance-heatmap.tsx)). It covers the portfolio's or region's markets; at market scope it keeps the market's region in view and outlines the selected cell. A product filter narrows every cell to that product. The last column counts the months below forecast, so a persistent shortfall ("24 of 24") stands apart from an isolated one.

- Cells use the variance tokens: light pairs below 5% either side, the same pairs inverted at 5% or more, and separate classes for exactly on forecast and unavailable (zero forecast). Each cell shows its signed value (`+4.3%`, `-0.0%` keeps the sign of a tiny miss, `0.0%`, `n/a`), so direction never depends on color.
- Source anomalies are a flag chip on the cell's corner with its own token pair and a hover note. They are listed separately in the legend and never change a cell's calculated class.
- Selecting a cell sets its market and month on the drill path. The table is an ARIA grid with one tab stop: arrow keys, Home/End and Ctrl+Home/End move between cells and Enter selects one. Each cell's accessible name gives the market, month, value, class, any anomaly and whether it is selected.

## Peer comparison

The analyst view compares up to five peer markets or regions on a Recharts radar ([`peer-comparison.tsx`](./src/features/dashboard/peer-comparison.tsx)). A "Compare" toggle picks markets or regions and a toggle button per peer adds or removes it; both are keyboard operable and every change is a history entry. Every peer uses the selected month and product filter.

- Axes: actual revenue, units, growth vs prior year and forecast attainment (calculated from summed facts), plus the source's market share. Share is a latest-month, whole-market source figure, so it is unavailable for regions, historical months and product filters.
- Each axis has its own scale, chosen to cover every peer and a reference point (zero, or 100% for attainment), and labelled on the chart with its centre and outer-ring values. Distances therefore compare peers on one axis, not across axes.
- A measure that is unavailable for any peer is not plotted, so it never reads as zero. The chart says which measures were left out, and the table shows "Unavailable" with the reason.
- The exact-values table under the chart lists every measure for every peer with its axis scale. Its peer headers open that peer on the drill path.
- Peers differ by line style (solid, dashed, dotted, dash-dot, long dash) as well as color. The legend, picker and table headers show the same line sample.

## Market alerts

"My market alerts" ([`src/features/alerts/`](./src/features/alerts/)) lets an analyst save a personal rule in this browser (`localStorage`). It is never shared or sent to the server.

- The form (TanStack Form validated by a Zod schema, built from shadcn Field components) enables a growth threshold, an attainment threshold, or both, in percent. Enabled thresholds must be finite numbers, and at least one condition must be on. Errors appear inline next to the input.
- A market matches when its whole-market growth or attainment for the selected month is strictly below an enabled threshold. A measure that is unavailable (zero denominator) never matches. Matches use their own "Alert match" badge and token, and never change or stand in for the source status.
- Saving applies the rule to the dashboard immediately. Writes go to storage one at a time, in order. If a write fails, the last persisted rule is restored and a persistent error alert explains why. Once every write has settled, the displayed rule is always the persisted one.

## Demo assistant

A clearly labeled demo assistant sits beside the dashboard ([`src/features/assistant/`](./src/features/assistant/)). It is not a language model: `POST /api/chat` ([`routes/api/chat.ts`](./src/routes/api/chat.ts)) matches the question against corrected fixtures ([`src/features/assistant/fixtures.json`](./src/features/assistant/fixtures.json)) and streams the canned answer as Server-Sent Events, following the starter [streaming contract](./frontend-assignment-starter-pack/CONTRACT.md) (`token` frames, then one terminal `done` with kind, confidence and citations, or a single `error`).

- The route validates `{ "question": string }` (1 to 500 characters) and answers anything else with a 400 JSON error. It never logs the question text. Generation stops as soon as the client disconnects or cancels the body.
- The client parses the stream incrementally: frames and multi-byte characters may be split across chunks, every frame is validated against the contract, and a malformed frame or a stream that ends before its terminal event is a failure. Token text is concatenated exactly as sent.
- An answer is complete only once its `done` metadata arrives; confidence and citations come only from that event. Until then the answer shows a waiting state, then the streamed text.
- **Stop** aborts the request while an answer streams. The text received so far stays visible, marked as a partial answer with no confidence or citations.
- An `error` event, a `done` of kind `error`, a malformed frame or a premature end of stream leaves a persistent failure alert in the answer (never only a toast), keeps any partial text marked as partial, and offers **Retry**, which asks the same question again in place.
- Low-confidence and declined (`abstain`) answers carry a plain-language note explaining how far to trust them.
- A single polite status region announces "answering", completion (with confidence and citation count), stopping or failure. Individual tokens are never announced.
- Answers sit on the assistant interpretation surface in an `aside` outside `main`, separate from the authoritative dashboard figures. Example questions show what the demo can answer.

### Limits

- It answers only the prepared scenarios below, by keyword match. It does not read the dashboard's current selection, reason over the dataset at request time, or remember earlier questions; a follow-up is matched on its own.
- Its text is interpretation. The dashboard figures and the citation previews, both calculated from the dataset, are the evidence; the answer never changes the dashboard unless you open a citation.
- Explanations of causes (why Germany dipped, what drives a gap) are out of reach: the data has no drivers, so answers say so.
- The conversation is not stored: reloading the page clears it.

### Verifying citations

[`citation-target.ts`](./src/features/assistant/citation-target.ts) resolves each citation against the canonical market, region, product and month identifiers. A citation resolves only when it names a month in the dataset and every identifier it names exists and agrees (a market's region must be that market's region); a citation with only a month is the portfolio. Anything else is unresolved: it is listed with the reason and offers no preview or dashboard link, so it never focuses a broader or unrelated scope.

A resolved citation opens a shadcn Sheet labeled "Reported source data" with the cited scope's exact figures and its next drill level, calculated from the dataset, not from the answer text. Focus moves to the sheet title and returns to the citation when the sheet closes. **Open … in the dashboard** replaces the month, drill path and product filter with the cited ones, keeps the view, map KPI and peer set, and closes the sheet. It is an ordinary navigation, so Back and Forward move between the previous dashboard state and the evidence; the conversation lives in React state beside the route and is unaffected.

### Fixture answers and known demo cases

Several starter answers contradicted the canonical dataset (for example, a net forecast miss, three at-risk markets, and Spain "close to plan"). The corrected fixtures keep the starter file's shape and keywords but restate every figure from the data, and [`fixtures.test.ts`](./src/features/assistant/fixtures.test.ts) recalculates each figure from the dataset. The dataset itself is unchanged.

| Scenario (example question)                        | Kind, confidence    | What it says                                                                                                                                                       |
| -------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Which markets are at risk this quarter?            | normal, high        | May 2026 source flags: Germany and Spain off track; the UK, France, Italy and Brazil at risk. Germany and the UK have the largest dollar shortfalls. No June data. |
| Why did Germany dip in March?                      | normal, high        | March revenue fell 27.2% from February across every product; the forecast fell too, so attainment stayed near 92%. The cause is not in the data.                   |
| How does APAC compare with Europe?                 | normal, high        | May 2026 revenue, forecast, attainment and growth for both regions.                                                                                                |
| What's driving the portfolio's forecast gap?       | low confidence, low | No net miss: $22,850,419 actual against $22,748,448 forecast (100.45%). Names the largest shortfalls but cannot explain them.                                      |
| Give me a full summary of portfolio health.        | normal, medium      | Long, multi-paragraph answer that exercises streaming and Stop.                                                                                                    |
| Anything else                                      | low confidence, low | Says there is no prepared answer and lists the supported scenarios.                                                                                                |
| A month outside June 2024 to May 2026, "next year" | abstain, low        | Declines: no data outside the horizon.                                                                                                                             |
| A month in the horizon the answer does not cover   | abstain, low        | Declines rather than answering with another month's figures (for example "at risk in 2025").                                                                       |
| Any question containing "force error"              | `error` event       | Simulated upstream failure.                                                                                                                                        |

Dates in a question (`2026-03`, "March 2026", "March", "Q1 2026", "2025", "this/last/next quarter", "next month/year") resolve against the dataset's latest month, not today's date. "May" counts as a month only after a preposition or before a year, so "Which markets may need attention?" is not read as a date.

## Accessibility

- **Landmarks and names**: one `main` for the dashboard and a labelled `aside` for the assistant; headings name the view and scope, and every chart, table, region and control has an accessible name.
- **Keyboard**: everything is reachable with Tab and visible focus rings. Charts that are pointer targets have keyboard equivalents: the map's market table, the trend's monthly history links, the heatmap's ARIA grid (arrow keys, Enter) and the peer toggles. Radix handles menus, toggle groups and the citation sheet, which moves focus to its title and returns it on close.
- **Never color alone**: source status, alert matches and map classes are text labels; variance values are signed; chart series and peers differ by line style; unavailable values are labelled, never shown as zero.
- **Contrast**: `npm run check:contrast` enforces WCAG AA for every token pair (see [Theme](#theme)).
- **Announcements**: the assistant has one polite status region; streamed tokens are not announced, and failures are persistent alerts.
- **Motion**: chart animation is off when the browser asks for reduced motion.

What I'd add next: automated axe checks in the Playwright suite, a manual pass with VoiceOver and NVDA over the charts' tabular equivalents and the streaming announcements, a dark and a forced-colors (Windows high contrast) theme, and a text summary of each chart's trend so screen-reader users get the takeaway without reading every row.

## Productionising

What is wired up in this repo, and what a real deployment would add. Each point links to the code or the section with the details.

- **Performance budgets.** [`npm run check:bundle`](#performance-budget) fails the build in CI when initial, per-chunk or total client JavaScript exceeds its gzip budget. Charts and the map are code-split but still server-rendered, so they cost no layout shift (measured CLS at or below 0.0073). Core Web Vitals (LCP, INP, CLS) are collected from real sessions by the [reporter](#resilience-and-observability).
- **No jank while streaming.** Tokens are appended as plain text to one answer, and the stream is parsed incrementally off the network chunks. Only the status region is announced, once per state change, never per token. The conversation state lives inside the assistant panel, so each token re-renders only the panel, never the dashboard's charts.
- **Client observability.** One [reporter](./src/observability/reporter.ts) collects web-vitals, React render errors from the section boundaries and uncaught errors and rejections, batched to a sink that is a stub today and is meant to be swapped for Sentry or an OpenTelemetry collector. See [below](#resilience-and-observability).
- **Resilience and hardening.** Per-card [error boundaries](#resilience-and-observability) with Retry; a route-level error page; a dataset that fails validation withholds figures rather than showing wrong ones; persistent (never toast-only) assistant failures with Retry; Stop keeps partial text marked as partial; and lazy chunks that fail to load can be retried.
- **Safely rendering the model's output.** Answers are rendered as React text (`whitespace-pre-wrap`), never as HTML or Markdown, and model text never goes through `dangerouslySetInnerHTML` (its only use is the shadcn Chart style tag, built from static chart config), so it cannot inject markup or scripts. Every stream frame is validated against the [contract schema](./src/features/assistant/chat-contract.ts) before it is used. Citations are resolved against the dataset's identifiers and anything unresolved gets no link; the figures in the evidence sheet are calculated from the dataset, never taken from the answer text. Confidence and citations come only from the terminal `done` event.
- **Built, served and cached.** `npm run build` produces a Nitro server with content-hashed client assets. Locally it runs as a single Node process (`npm start`); on Vercel, Nitro emits Vercel's output format, so static assets are served from Vercel's CDN and the page and `/api/chat` run as functions (see [Deployment](#deployment)). The dataset is validated once per server process and the route loader has `staleTime: Infinity`, so client navigations do not refetch it. `/api/chat` responses are marked uncached (`Cache-Control: no-cache, no-transform`), which a unit test checks, so neither a proxy nor the browser replays an old answer. I have not set custom cache headers beyond the platform's defaults for hashed assets.
- **CI/CD.** The [CI workflow](./.github/workflows/ci.yml) runs on every push and pull request: lint, format, typecheck, contrast and Vitest, then the production build, bundle budget and Playwright against the production server, uploading the report and traces on failure. Vercel builds every push, gives pull requests preview URLs, and its Deployment Checks hold production promotion until CI passes. `npm run test:live` re-runs the demo journey and the SSE flush test against the deployed URL.

### Resilience and observability

**Error boundaries.** Each dashboard card (revenue trend, market map, forecast variance heatmap, peer comparison, market alerts), the assistant panel and each assistant answer sit behind their own [`SectionBoundary`](./src/components/section-boundary.tsx). A render failure replaces only that section with a persistent alert naming it and a **Retry** that remounts it; the rest of the console keeps working. The conversation state lives outside the assistant's boundary, so a failed render never loses earlier answers or interrupts a streaming one. A failure while loading the route still shows the route-level error page.

**Reporting.** [`src/observability/reporter.ts`](./src/observability/reporter.ts) is the single client reporter. It records:

- Core Web Vitals LCP, INP and CLS, via `web-vitals` (loaded lazily after hydration).
- React render errors caught by the boundaries, with the boundary name and component stack.
- `window` `error` and `unhandledrejection` events.

Errors are reported by name and stack-frame locations only, never by message, because messages can embed what the user typed; no question text, answer text or form input is ever sent. Reporting is fire-and-forget: events are queued, sent in batches after a second (or immediately when the page is hidden), and a failing sink is swallowed, so it never blocks rendering or the assistant stream.

The sink is one function. In development it logs to the console; in production it batches events into `navigator.sendBeacon` to [`POST /api/telemetry`](./src/routes/api/telemetry.ts), a stub that only answers 204 and stores nothing. A real deployment would swap the sink with `setTelemetrySink` for Sentry (`captureException` plus its web-vitals integration) or an OpenTelemetry collector (OTLP logs and metrics), and add release tagging, source maps for the stack frames, sampling and session context, none of which is wired up here.

### Performance budget

[`scripts/check-bundle.mjs`](./scripts/check-bundle.mjs) (`npm run check:bundle`, after `npm run build`) prints each client chunk's raw, gzip and brotli size. It also marks each chunk **initial** or **lazy**. The initial set is everything the server's manifest preloads for the page, plus those chunks' static imports. The check fails when gzip sizes exceed:

| Budget (gzip)         | Limit  | Now      |
| --------------------- | ------ | -------- |
| Initial JavaScript    | 250 KB | 241.1 KB |
| Any single chunk      | 150 KB | 138.1 KB |
| All client JavaScript | 450 KB | 418.9 KB |

Before the split, everything except `web-vitals` loaded up front:

|                 | Raw       | Gzip     | Brotli   |
| --------------- | --------- | -------- | -------- |
| Initial, before | 1316.8 KB | 404.3 KB | 341.9 KB |
| Initial, after  | 770.7 KB  | 241.1 KB | 209.5 KB |
| All JS, before  | 1324.8 KB | 407.4 KB | 344.7 KB |
| All JS, after   | 1334.9 KB | 418.9 KB | 362.4 KB |

The lazy chunks are Recharts with d3 (about 94 KB gzip; Rolldown names this shared chunk after a module in it, currently `use-prefers-reduced-motion-*.js`), the map's country shapes and projection (49 KB), the trend chart (15 KB), peer comparison (13 KB) and the variance heatmap (4 KB). React, the router and the cards that every view shows stay initial.

**Splitting decisions.**

- **What is split.** Four sections load on demand, all declared in [`lazy-sections.ts`](./src/features/dashboard/lazy-sections.ts) with [`lazyWithPreload`](./src/lib/lazy-with-preload.tsx):
  - The map's SVG drawing ([`market-map-shapes.tsx`](./src/features/dashboard/market-map-shapes.tsx), with the world geometry and projection). The map card's KPI toggle, legend and accessible table stay initial.
  - The trend chart (Recharts). Its data table stays initial.
  - The analyst-only variance heatmap and peer comparison cards.
- **Executive view.** It still needs the chart and the map, but they no longer block the entry and route chunks. The analyst-only cards are never loaded unless the user opens that view.
- **No skeletons on first load.** The server awaits every section before rendering, so the HTML always holds the real content. The client entry, [`src/client.tsx`](./src/client.tsx) (TanStack Start's default entry plus one step), loads the sections the URL shows before hydrating. Those chunks are fetched alongside the route chunks.
  - This is needed because a section that is still loading would lose its server HTML to its Skeleton on any update during hydration. The router's rewrite of a hand-edited URL is one such update.
  - `lazyWithPreload` renders synchronously once a module has loaded, unlike `React.lazy`, which suspends on each type's first render.
  - Doing this with a top-level `await` instead made Rolldown fragment the graph into about 25 chunks, adding 6.6 KB gzip.
- **Client navigation.** Hovering or focusing the **Analyst** toggle preloads its cards. Until a section loads, a `Skeleton` holds the card's final height:
  - Heatmap: the portfolio or region size.
  - Peer comparison: with or without peers.
  - Map: the map's aspect ratio.
  - Trend chart: the chart's height.

  The heights were measured at 390 px and 1440 px wide. The Skeleton is a `role="status"` with the section's name and does not pulse under reduced motion.

- **Failure.** If a chunk fails to load, the section's error boundary shows its alert, and **Retry** requests the chunk again.

**Measured effect** (production server, Chromium, Playwright):

- CLS stays at or below 0.0073 in both views on desktop and mobile, with and without peers and region scope.
- No long task comes from the split; the remaining ~75 ms task is hydration.
- With three peers, the peer radar's first render adds one ~245 ms task. It is Recharts rendering the radar, not code loading.

## Demo journey

One path that exercises the dashboard and assistant together, keyboard only. [`e2e/demo-journey.spec.ts`](./e2e/demo-journey.spec.ts) runs it with Tab, Enter and arrow keys against the production server and the real `/api/chat` endpoint, and fails on any browser error or failed request (`npm run test:journey`, or `npm run test:journey:dev` for the dev server).

1. Open `/`, the executive overview for the portfolio in May 2026.
2. In the **Market map**, Tab to **Germany** in the table under the map (the map's keyboard equivalent) and press Enter. The URL becomes `?region=eu&market=de`; revenue is USD 1,676,586 and the source status reads "Off track".
3. Open the **Month** picker, choose **April 2026**. The URL gains `month=2026-04`; revenue is USD 1,657,974.
4. In the **Demo assistant**, type "Why did Germany dip in March?" and press Enter. The answer streams, then shows "Confidence: High" with five citations.
5. Open the citation **Germany, Mar 2026 (largest dip)**. The "Reported source data" sheet shows USD 1,211,930 and -31.0% YoY, calculated from the dataset; the URL is unchanged.
6. Choose **Open Germany, March 2026 in the dashboard**. The URL becomes `?month=2026-03&region=eu&market=de` and the dashboard shows USD 1,211,930.
7. Press Back: April 2026 returns, with the answer still in the conversation. Back again reaches May 2026; Forward twice returns to March 2026.

Other cases worth trying are in [Fixture answers and known demo cases](#fixture-answers-and-known-demo-cases): "force error" for the failure alert and Retry, "Give me a full summary of portfolio health." for Stop, and "next year" for a declined answer.

## Theme

Colors are semantic CSS variables in [`src/styles.css`](./src/styles.css) (light theme only; tokens are structured so a dark theme can be added). Besides the shadcn tokens, the theme defines surface/foreground pairs for source status (on track, at risk, off track), calculated variance (positive, negative, zero, unavailable), user alert match, source anomaly and assistant interpretation, plus a five-color chart palette and the market map classes. `npm run check:contrast` enforces 4.5:1 for each text pair, 3:1 for chart marks, and 3:1 for the covered-country outline on every map fill.

## Front-end approach & decisions

The options I weighed for each area, and what I picked.

- **Framework / meta-framework: TanStack Start (over Next.js App Router and Remix).** I've been working with the TanStack stack, especially Query, and it's great; I've used their Router too and liked it. Start came out as stable with really good reviews, so I stuck with their stack. In practice it gave me SSR, a server-only loader for the dataset, a server route for `/api/chat` in the same app, and typed, validated search params, which is most of what this console needed.
- **Component library and design tokens: shadcn/ui on Radix with Tailwind CSS v4 tokens.** MUI and Ant Design, Base UI or React Aria under shadcn, and plain Radix with CSS Modules were the alternatives; the trade-offs are in [ADR 0001](./docs/adr/0001-shadcn-ui-on-radix-with-tailwind-tokens.md). Colors are semantic token pairs with domain tokens for status, variance, alert match, anomaly and the assistant surface (see [Theme](#theme)).
- **Streaming approach: Server-Sent Events over `fetch`, with a small hand-written parser.** WebSockets, the Vercel AI SDK, `EventSource` and RSC streaming were the other options. For this particular situation SSE is a really good fit: it's cheaper and less complex, and it solves the problem. `EventSource` only does GET, so the client reads the `POST` response body and parses frames itself, validating each one against the contract.
- **Trustworthy AI output.** The assistant has its own labelled "Interpretation" surface in an `aside`, separate from the authoritative dashboard in `main`. Confidence and citations come only from the final `done` event; low confidence and abstention carry a plain-language note; citations open the cited figures calculated from the dataset, and unresolvable ones get no link. Several starter answers contradicted the data, so I corrected the fixtures (not the dataset) and a test recalculates every figure they quote (see [Fixture answers](#fixture-answers-and-known-demo-cases)).
- **Data-viz library: Recharts for the trend and radar, D3 geo for the choropleth, and a semantic HTML grid for the heatmap.** Alternatives were visx, ECharts, Nivo, Vega-Lite, and Mapbox or deck.gl for the map. I've used Recharts before and liked it, and shadcn's Chart component sits on it. The map doesn't need tiles or an API key, so a plain SVG projected with D3 geo is enough. The heatmap is a table, which makes it a natural ARIA grid.
- **Client and server state: route loader + URL + React state, no extra state library.** The dataset is immutable, so the route loader with `staleTime: Infinity` covers fetching and caching. TanStack Query would be the evolution once there is real async server state (live data, mutations), since that's where it's a good fit. Zustand only if local state with `useState` and context stops working well, which it hasn't here. See [State ownership](#state-ownership).
- **Coordinated views and URL state.** Every selection that should be shareable is a validated search param, and every card derives from the same normalized URL state, so a selection in one view updates the others, links restore the same evidence and Back/Forward step through selections (see [Dashboard state](#dashboard-state)).
- **Forms and validation: TanStack Form + Zod, rendered with shadcn Field components.** Mostly because I was already using TanStack Start and Router, so it keeps one ecosystem, and Zod was already validating the dataset, the URL and the stream. The alternatives were React Hook Form, Conform and native forms. The alert rule form has conditional fields, cross-field validation ("at least one condition") and optimistic saves with rollback, which makes it non-trivial (see [Market alerts](#market-alerts)).

## Testing

114 Vitest tests (93 cases, some parameterised with `it.each`) in 16 files, and 26 Playwright tests in 10 files. CI runs both on every push; Playwright runs against the production build, not the dev server.

**Unit (Vitest)**: pure logic where boundary cases are cheap and deterministic.

| File                                                                                                                                                                 | Covers                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [`dataset.test.ts`](./src/market-data/dataset.test.ts)                                                                                                               | Dataset validation: unknown references, duplicate or missing fact rows, month order, latest month                     |
| [`metrics.test.ts`](./src/market-data/metrics.test.ts)                                                                                                               | Ratios from summed facts, zero denominators, status and share only for the latest month, breakdowns, top movers       |
| [`format.test.ts`](./src/market-data/format.test.ts)                                                                                                                 | Compact currency formatting                                                                                           |
| [`dashboard-search.test.ts`](./src/features/dashboard/dashboard-search.test.ts)                                                                                      | URL normalization: defaults, malformed and unknown values, region from market, peer sets                              |
| [`market-map-data.test.ts`](./src/features/dashboard/market-map-data.test.ts), [`market-map-geometry.test.ts`](./src/features/dashboard/market-map-geometry.test.ts) | Map classes, on-forecast and unavailable values, legend steps; all 13 markets resolve to their country                |
| [`variance-heatmap-data.test.ts`](./src/features/dashboard/variance-heatmap-data.test.ts)                                                                            | Variance classes, anomalies kept separate, months-below-forecast count                                                |
| [`peer-comparison-data.test.ts`](./src/features/dashboard/peer-comparison-data.test.ts)                                                                              | Peer measures from summed facts, share unavailable for history, products and regions, the product filter, axis scales |
| [`sse-parser.test.ts`](./src/features/assistant/sse-parser.test.ts)                                                                                                  | Frames split across chunks, CRLF, comments, malformed JSON, events outside the contract, end mid-frame                |
| [`chat-stream.test.ts`](./src/features/assistant/chat-stream.test.ts)                                                                                                | Exact token reconstruction, error event, stopping on disconnect, 400 on bad input, uncached stream, premature EOF     |
| [`citation-target.test.ts`](./src/features/assistant/citation-target.test.ts)                                                                                        | Citation resolution and the dashboard link it produces                                                                |
| [`fixtures.test.ts`](./src/features/assistant/fixtures.test.ts)                                                                                                      | Every corrected fixture figure recalculated from the dataset; scenario routing and date handling                      |
| [`reporter.test.ts`](./src/observability/reporter.test.ts)                                                                                                           | Errors reported by name and location only; a failing sink is swallowed                                                |

**Component (Vitest + Testing Library)**: visible states that are hard to reach reliably in a browser.

| File                                                                            | Covers                                                                                                                                 |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [`assistant-panel.test.tsx`](./src/features/assistant/assistant-panel.test.tsx) | With a controlled fetch: split frames, low confidence, abstention, Stop, terminal error and Retry, premature EOF, unresolved citations |
| [`market-alerts.test.tsx`](./src/features/alerts/market-alerts.test.tsx)        | Inline validation errors, saving and matches, rollback when storage fails                                                              |
| [`section-boundary.test.tsx`](./src/components/section-boundary.test.tsx)       | A failing card is contained, Retry remounts it, the report carries no user text                                                        |

**End to end (Playwright, Chromium, production server, real `/api/chat`)**: the [demo journey](#demo-journey) by keyboard alone, plus one spec per area: [smoke and locale](./e2e/smoke.spec.ts), [executive overview](./e2e/executive-overview.spec.ts), [drill path and URL state](./e2e/drill-path.spec.ts), [revenue trend](./e2e/entity-revenue-trend.spec.ts), [market map](./e2e/market-map.spec.ts), [variance heatmap](./e2e/variance-heatmap.spec.ts), [peer comparison](./e2e/peer-comparison.spec.ts), [assistant streaming and the SSE flush](./e2e/assistant.spec.ts) and [citations](./e2e/citations.spec.ts). Every spec fails on browser console errors, and assertions use roles, names and text, never colors.

**Deliberately skipped:**

- **Generated shadcn primitives and Radix internals.** They're tested upstream; I test the behavior features build from them.
- **Implementation details.** Tests assert what is rendered, persisted or in the URL, not component structure, internal state or render counts, so refactors don't break them.
- **Visual regression.** Pixel snapshots of charts are brittle across fonts and platforms; contrast is checked by `check:contrast` and color-independence by text assertions instead.
- **Automated accessibility scanning (axe).** Keyboard paths and accessible names are asserted directly in E2E; axe is on the [list to add](#accessibility).
- **Cross-browser and mobile E2E.** Only desktop Chromium runs in CI to keep the gate fast; layout shift on a mobile viewport was measured during the bundle work but isn't part of the gate.
- **Load and backend tests.** The backend is a fixture service by design, so there is nothing meaningful to load-test.

## Key technical decisions

- **TanStack Start over Next.js.** Next has been changing a lot over the years, and it seems like they don't really know what good looks like. TanStack's stack has been great to work with, and Start covers what this console needs: SSR, server functions and typed URL state.
- **SSE for streaming.** Cheaper and less complex than the alternatives, and it solves the problem (see [above](#front-end-approach--decisions)).
- **The URL is the dashboard's state.** Shareable links and Back/Forward come for free, and there's no client store to keep in sync.
- **Validate at every boundary with Zod.** Dataset, URL, chat request, stream frames, fixtures and the alert form are all checked where they enter, so the rest of the code works with trusted types and no `any`.
- **Correct the fixtures, never the dataset.** The data is the source of truth; answers that contradicted it were rewritten and are now checked by a test.

## Engineering standards

**Followed:** strict TypeScript with no `any` at runtime boundaries; ESLint (TypeScript and React Hooks rules) and Prettier; a WCAG AA contrast check over every token pair; a client bundle budget; a CI gate that runs all of it plus unit and E2E tests on every push; feature-based folders with tests next to the code; owned UI primitives updated through the shadcn CLI; a spec, small numbered tickets and an ADR for decisions with real alternatives.

**Skipped, as next steps:** a dark theme (tokens are structured for it), i18n of UI strings (numbers and dates are already locale-aware), and commit conventions (Conventional Commits with a commit lint hook). I also left out the features the assignment didn't require. And I didn't spend effort on the backend: telemetry is a stub and the assistant is a fixture service, since this is a front-end exercise.

## How I used AI tools

I used **GitHub Copilot** with [Matt Pocock's skills](https://github.com/mattpocock/skills), installed into [`.agents/skills/`](./.agents/skills/) and pinned in [`skills-lock.json`](./skills-lock.json), following the flow they suggest:

1. **Grill** (`grill-with-docs`): the agent questions me about the problem until the domain and edge cases are clear (for example: status and share are latest-month only, a zero denominator is unavailable, not zero).
2. **To spec** (`to-spec`): turns that into [`spec.md`](./.scratch/market-operations-console/spec.md) with user stories, implementation decisions and testing decisions.
3. **To tickets** (`to-tickets`): splits the spec into small, numbered tickets with acceptance criteria and blockers under [`.scratch/`](./.scratch/market-operations-console/issues/).
4. **Implement** (`implement`, with `tdd` and `code-review`): one ticket at a time, test-first where there's a seam, with typecheck and tests run along the way, then a review of the diff before committing.

**Repeatable.** [`AGENTS.md`](./AGENTS.md) points every session at the same issue tracker, triage labels and domain docs; the skills are versioned in the repo; and each ticket carries its own acceptance criteria, so a fresh session can pick up any ticket without the earlier conversation.

**Keeping the code at my standard.** The CI gate is the same for AI-written and hand-written code; the spec's decisions (state ownership, token rules, what to test) are what the agent implements against, and I review every diff.

**Do's:** spend the time up front on the grilling and the spec; keep tickets small; make the agent prove things with tests and real browser runs. **Don'ts:** don't let it pick the architecture or the libraries; don't accept figures or claims it didn't check against the data; and don't let it write the reasoning in this README. These sections are my answers, which the agent only helped edit.

## What I'd do differently with more time

- **Structure the project with globals.** Shared `components`, `utils` and `hooks` at the top level when something is used in more than one feature, and kept at feature level when only that feature uses it.
- **Build the features that weren't required**, such as the dark theme, UI string i18n and the other stretch goals.
- **Gate deploys in GitHub Actions.** Configure the workflow so a deploy is only triggered once the checks pass. Today Vercel builds every push and only holds the production promotion until CI is green.

## Screenshots

Taken from the production build at 1440 × 900. A [video walkthrough of the demo journey](./docs/screenshots/demo-walkthrough.webm) (WebM) is also available.

**Executive overview**: portfolio, May 2026.

![Executive overview](./docs/screenshots/executive-overview.png)

**Analyst deep-dive**: Europe, with Germany, the UK and France as peers.

![Analyst deep-dive](./docs/screenshots/analyst-deep-dive.png)

**Assistant states**

| Streaming                                                       | Cited answer                                                        | Low confidence                                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| ![Streaming answer](./docs/screenshots/assistant-streaming.png) | ![Cited answer](./docs/screenshots/assistant-cited-answer.png)      | ![Low-confidence answer](./docs/screenshots/assistant-low-confidence.png) |
| **Abstention**                                                  | **Error**                                                           |                                                                           |
| ![Declined answer](./docs/screenshots/assistant-abstention.png) | ![Failed answer with Retry](./docs/screenshots/assistant-error.png) |                                                                           |

**Citation evidence sheet**: the cited figures, calculated from the dataset.

![Citation evidence sheet](./docs/screenshots/assistant-evidence-sheet.png)

**Alert form with a validation error**

![Alert form validation error](./docs/screenshots/alert-form-validation.png)
