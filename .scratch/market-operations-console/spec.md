# Market Operations Console

Status: ready-for-agent

## Problem Statement

A commercial operations team needs to decide which markets and products deserve attention. Executives need a concise read on portfolio health; analysts need to examine performance against forecast and prior year, compare peers, and explain what changed. Both need to distinguish reported figures from assistant interpretation. A plausible answer without traceable evidence, or a status displayed for the wrong month, can send the team in the wrong direction.

## Solution

Build a front-end console over the canonical starter dataset. An executive overview and an analyst deep-dive share a navigable drill path, selected month and shareable filters. A separate, clearly labeled demo assistant streams fixture-backed answers and links citations to the corresponding dashboard evidence. Users can configure browser-local alert thresholds without altering source status.

## User Stories

1. As an executive, I want the console to open on the latest month in executive view, so that I can assess current performance immediately.
2. As an executive, I want portfolio revenue, growth, forecast attainment and a trend at a glance, so that I can tell whether performance needs attention.
3. As an executive, I want to see top movers and separate counts for at-risk and off-track markets, so that I can prioritize follow-up.
4. As an analyst, I want a dense view with detailed metrics and tables, so that I can investigate without leaving the same dataset.
5. As an analyst, I want to switch between executive and analyst views without losing my drill path or month, so that I can change detail level without starting over.
6. As an analyst, I want to drill from portfolio to region to market to product within that market, so that I can isolate the source of a change.
7. As an analyst, I want breadcrumbs to move back up the hierarchy, so that I can keep my bearings.
8. As an analyst, I want to identify countries above or below a selected KPI on a choropleth, so that I can see geographic patterns.
9. As an analyst, I want to select a country on the map or in its equivalent table, so that either path opens the same market.
10. As an analyst, I want non-covered countries to look different from countries with actual values, so that I do not interpret missing data as zero.
11. As an analyst, I want to compare multiple peer markets or regions on a radar chart, so that I can see where their profiles differ.
12. As an analyst, I want labeled scales and exact values for the same radar metrics, so that normalized distances do not mislead me.
13. As an analyst, I want actual, forecast and prior-year revenue plotted for the selected entity, so that I can see longer-term performance.
14. As an analyst, I want the selected month marked on the full trend, so that I can place a point in context without losing the rest of the history.
15. As an analyst, I want a markets × months forecast-variance heatmap, so that I can distinguish persistent shortfalls from isolated ones.
16. As an analyst, I want selecting a heatmap cell to set the market and month together, so that I can open the same observation in the other views.
17. As an analyst, I want changing the month to update every applicable metric and chart, so that I am not comparing figures from different months by accident.
18. As an analyst, I want historical market status and share to be marked unavailable, so that I do not mistake the latest snapshot for history.
19. As an analyst, I want source anomaly markers and calculated variance to remain distinguishable, so that an arithmetic result is not mistaken for a source annotation.
20. As an analyst, I want source status and calculated attainment shown separately, so that apparent exceptions such as an off-track market above forecast remain intelligible.
21. As a colleague, I want a shared URL to restore the drill path, month, view and supported filters, so that I can inspect the same evidence.
22. As a colleague, I want browser Back and Forward to restore committed selections, so that exploring a linked view is reversible.
23. As a multi-market user, I want explicit currency, locale-sensitive numbers and stable month labels, so that I can understand figures without assuming a currency conversion.
24. As a keyboard user, I want to reach chart data and activate available drill actions without using a pointer, so that I have equivalent analytical access.
25. As a user who cannot rely on color, I want textual values, legends and non-color signals, so that I can distinguish positive, negative, zero and unavailable readings.
26. As an analyst, I want to ask the assistant which markets need attention and why, so that I know where to inspect the data.
27. As an analyst, I want to ask about Germany’s March dip, compare APAC with Europe, or review the reported portfolio forecast gap, so that I can investigate common scenarios in natural language.
28. As a first-time user, I want example questions, so that I know what the demo can answer.
29. As an assistant user, I want an immediate waiting state followed by progressively rendered text, so that I know my question is being processed.
30. As an assistant user, I want to stop generation and keep incomplete text visibly marked, so that I can interrupt an answer without mistaking it for a finished one.
31. As an assistant user, I want low confidence and abstention labeled in plain language, so that I can judge whether an answer is actionable.
32. As an assistant user, I want the assistant to acknowledge missing coverage or unknown causes instead of making them up, so that I do not act on unsupported claims.
33. As an assistant user, I want a clear failure state and an option to retry, so that I can recover from a broken stream.
34. As an assistant user, I want citations pointing to specific markets, products, regions and periods where applicable, so that I can verify claims myself.
35. As an assistant user, I want opening a citation to focus the dashboard while retaining my conversation, so that verifying evidence does not interrupt my work.
36. As a reader, I want assistant output visually and structurally separated from authoritative data, so that I can tell interpretation from measurement.
37. As a screen-reader user, I want progress and completion announced without each token being read as a separate update, so that streaming remains usable.
38. As an analyst, I want to configure a growth threshold, an attainment threshold or both, so that I can flag markets using criteria relevant to my work.
39. As an analyst, I want invalid thresholds explained inline and enabled conditions clearly described, so that I know exactly what the rule matches.
40. As an analyst, I want saved rules to persist in my browser and update the dashboard immediately, so that I can work without a separate account or backend.
41. As an analyst, I want a failed save to restore the previous rule and explain what happened, so that I never mistake an unsaved rule for an active one.
42. As an analyst, I want my alert matches separated from source status, so that personal criteria cannot change the organization’s reported status.
43. As an evaluator, I want repeatable development and production commands and documented demo cases, so that I can run the submission and assess its trade-offs.

## Implementation Decisions

- Use React 19 with React Compiler, TanStack Start and Router, Vite, strict TypeScript, npm with a lockfile, ESLint with TypeScript and React Hooks rules, and Prettier. Ship a Node/Nitro production build that serves a working SSE route without buffering the response. Do not use `any` to bridge runtime data boundaries.
- Keep routing thin and group dashboard, assistant and alerts as features. Keep components, styles, state and helpers close to their callers; share primitives and market-domain behavior where needed. Use shadcn/ui for primitives (see the UI primitives decision below), Recharts for trend and radar, locally bundled licensed Natural Earth geometry with D3 geo for the choropleth, and semantic HTML for the heatmap. Verify the ISO join for all 13 markets.
- Build UI primitives with shadcn/ui on the Radix base, Tailwind CSS v4 and CSS-variable design tokens (ADR 0001). Initialize and add components through the shadcn CLI against the TanStack Start setup (no RSC). Commit its configuration, and treat generated primitives as owned code in one shared primitives location. Update them through the CLI's diff workflow rather than hand-copying. Feature components compose primitives; one-off needs are met by composition or a named variant on the primitive, not by forking it or piling up conflicting class overrides. Use the bundled class-merging helper for conditional classes.
- Express every color through semantic token pairs (surface plus foreground) in the root theme, never raw palette utilities in feature code. Extend the shadcn token set with domain tokens for source status (on track, at risk, off track), calculated variance (positive, negative, zero, unavailable), user alert match, source anomaly, assistant interpretation surface and the chart palette. Chart, choropleth and heatmap colors read the same tokens. Token pairs must meet WCAG AA contrast, and every colored signal is paired with text or an icon. Ship a light theme only, structuring tokens so a dark theme can be added later.
- Map interactions to shadcn primitives where one fits: Breadcrumb for the drill path, ToggleGroup for the executive/analyst view and KPI choice, Select for month, Badge variants for source status and alert matches, Table for tabular equivalents and detail tables, Sheet or Dialog for the citation source preview, Field components for the alert form, Alert for persistent errors, Skeleton for loading, and Tooltip only for supplementary detail that is also available without hover. Build Recharts charts inside the shadcn Chart container on Recharts v3 with the accessibility layer enabled, an explicit height, and series colors drawn from chart tokens through the chart config. Do not adopt shadcn's AI Elements or toast-only error reporting; the assistant UI and persistent error states are built from core primitives to meet the streaming, partial-answer and announcement rules below. Respect reduced motion for primitive and chart animations.
- Validate the immutable snapshot and references at a typed server boundary and use the route loader for fetching and caching. Keep shareable dashboard state, including the peer comparison set, in validated URL search params; keep transient UI and the conversation in React state. Normalize malformed, unknown or incompatible selections against the dataset; preserve compatible filters on drill-down and view changes.
- Preserve the canonical dataset. Sum actual, forecast, prior-year and unit facts before deriving ratios. Growth is actual minus prior year divided by prior year; attainment is actual divided by forecast; variance is actual minus forecast divided by forecast. A zero denominator is unavailable, not zero. Keep source USD. Use locale-sensitive dates and measures, compact numbers in summaries and exact values in detail.
- Source market status and synthetic market share apply only to the overall market in the latest month. Do not infer either for historical months or product slices, or synthesize regional market share. Count the at-risk and off-track source flags separately. Treat cited anomalies, calculated measures and user alert matches as distinct concepts.
- A map or table market selection opens that market; a heatmap cell opens its market and month. Month selection updates metrics and comparisons and highlights the selected point in the full trend. Provide responsive layouts, keyboard alternatives with equivalent actions, accessible chart names and descriptions, visible focus, and reduced-motion behavior.
- Adapt the starter fixture service to a typed `POST /api/chat` using the existing SSE token, terminal metadata and error contract. Parse and validate frames incrementally; preserve exact token text and support abort, premature EOF, retry and partial responses. Only final metadata gives a completed answer citations and confidence. Stop server-side generation on disconnect and do not log question text.
- Correct inconsistent mock answers rather than changing the dataset. At the May 2026 portfolio scope, actual revenue is $22,850,419 against $22,748,448 forecast, or 100.45% attainment; there is no net miss. May has four at-risk markets and two off-track markets. Germany and the UK have the largest May market-level dollar shortfalls. Distinguish incomplete quarter coverage and unknown causes from observed shortfalls. Unsupported dates and out-of-horizon questions must not trigger confident unrelated answers. Preserve normal, low-confidence, abstention, error and long-stream demo cases.
- Resolve citations against canonical market, region, product and month identifiers. Offer a source-data preview and a dashboard link that selects the cited scope and month, discards conflicting filters and keeps the conversation intact.
- Use TanStack Form and Zod, rendered with shadcn Field components (label, description and error wired to the input), for one or both enabled thresholds. Each enabled threshold must be finite; at least one must be enabled. A market matches when an available calculated KPI is strictly below either corresponding enabled threshold for the selected month. Keep one browser-local configuration, serialize saves, apply changes optimistically and restore the last saved rule on failure. Surface storage and validation errors accessibly.
- Document the stack rationale, state ownership, source-data semantics, assistant limits, accessibility choices, known demo cases and development/deployment commands in the README.

## Testing Decisions

- Use the running application through the browser as the primary seam. In Playwright, drill into a market using a chart control or its equivalent, change the month, ask a supported question, open a citation, and verify authoritative figures and URL state. Exercise Back/Forward from the evidence view. Check against the real fixture endpoint rather than replacing it with a fake success response.
- Use Vitest and Testing Library only where the browser happy path does not make boundary cases cheap or deterministic. Exercise visible assistant transitions with a controlled fetch response (split frames, low confidence, abstention, stop, terminal error and premature EOF) and exercise invalid alert inputs and optimistic rollback with a controlled storage failure. Assert what is rendered or persisted rather than component structure, internal state or the number of renders.
- Test exposed metric and data-validation behavior directly for aggregate ratios, zero denominators, historical status/share restrictions and invalid references. Use the starter data and documented SSE examples as behavioral prior art; there is no existing application test suite to extend.
- Verify keyboard navigation and equivalent drill actions without relying on color, and inspect browser errors. Lint, formatting, type checking and the production build pass from the first ticket onward; each ticket keeps them green and adds its own browser or unit tests rather than deferring verification to a final ticket. Smoke-test the production process for an initial SSE token before the terminal metadata event as soon as the chat route exists.
- Do not test generated shadcn primitives or Radix internals; test the behavior features build from them.

## Out of Scope

- Real LLM, RAG, forecasting, data pipelines, authentication, and a production backend.
- Shared or server-persisted alerts, scheduled notifications and multi-user workflows.
- Optional stretch features: live data updates, table virtualization, dashboard-aware chat and command palette.
- Growth-versus-share scatterplot, invented historical status/share and fixture answers for arbitrary unseen analytical questions.
- Dark mode and theme switching, and component libraries other than shadcn/ui (MUI, Ant Design).

## Further Notes

The starter data and event contract are the interoperability baseline. The source data is synthetic; assistant confidence describes the demo answer and its evidence, not the reliability of the data. The local issue label describes the readiness of this specification and does not indicate that the app has been implemented.
