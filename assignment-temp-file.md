Front-End Engineer: Take-Home Assignment

Build the front-end for a Market Operations console
You'll be building the surfaces where AI outputs meet real users: a streaming assistant and a dense analytical dashboard over a market operations dataset. This is your chance to show us your front-end engineering philosophy and your taste for AI-driven interfaces, in action.
We care as much about how you build it as what you build.

What to build
A commercial operations team tracks a portfolio of products sold across many country markets, watches performance against forecast, and decides where to focus. You are building the console they use to read that performance and ask questions about it, for users who need to trust what they see and act on it. The scenario is fixed for every candidate, and we provide the data, so submissions are comparable.
The data
We provide a dataset (JSON) in the starter pack, organised as a four-level hierarchy:
Portfolio: all products across all markets.
Region: e.g. North America, Europe, APAC, LATAM.
Market (country): roughly a dozen markets, each with an ISO country code.
Product: a handful of products in the portfolio.
For each market (and each product within it), the data carries a monthly time-series over the last ~24 periods (actual revenue, units, forecast, and prior-year) plus a set of KPIs: revenue, growth %, market share, forecast attainment (actual vs forecast), and a status flag (on-track / at-risk / off-track) with anomaly markers.
Build two connected surfaces over this data.

1. A conversational assistant (streaming chat)
   Users ask questions in natural language and get answers that stream in progressively. Your chat surface should:
   Stream responses token-by-token (Server-Sent Events or streaming fetch), with clear in-progress states and the ability to stop a generation.
   Cite its evidence: tie each answer (or the claims within it) back to the specific markets, products, and periods it used, so a user can verify rather than just trust.
   Surface confidence / uncertainty honestly and legibly. Make it clear when the assistant is sure and when it isn't, and have it say so when a question can't be answered from the data (for example, a forecast beyond the provided horizon) rather than inventing one.
   Distinguish AI-generated content from authoritative, source-of-truth data, visually and structurally. In an enterprise setting, that line matters.
   Questions it should handle include "Which markets are at risk this quarter, and why?", "Why did Germany's revenue dip in [period]?", "Compare APAC and Europe on growth and forecast attainment", and "What's driving the portfolio's forecast miss?".
2. An analytical dashboard
   A dense, well-organised view over the same data. It should let a user:
   Drill down through the hierarchy (portfolio → region → market → product) without losing context.
   Read portfolio health at a glance: totals, trend, top movers, and how many markets are at risk.
   See markets on a geographic map (choropleth) coloured by a KPI, with click-to-drill into a market.
   Compare several markets or regions across KPIs on a radar / spider chart.
   Track a time-series (actual vs forecast vs prior-year) for the selected entity.
   Add one more advanced visualisation of your choice: a heat map (markets × periods on a diverging colour scale) or a growth-vs-share scatter / bubble chart.
   Switch between an executive overview (health and top risks, minimal numbers) and an analyst deep-dive (full metrics, dense tables, every drill path), so the same data serves two audiences with different mental models.

Wire the views together. A selection in one place should filter or focus the others: click a country on the map and the dashboard drills in; brush a region of the scatter and the table narrows; pick a period and the radar and time-series follow. Reflect the current drill path, selection, and filters in the URL, so a view is shareable and back/forward works.
Keep the charts accessible. Every visualisation (the map and heat map especially) needs an accessible alternative: a data table or equivalent, ARIA, keyboard-reachable data points, and never colour as the only signal.
Format currencies, large numbers (e.g. 1.2M), percentages, and dates appropriately for a multi-market audience.
Include at least one non-trivial, schema-validated form. An alert / threshold configurator is a natural fit (for example, flagging any market whose growth is below X% or whose forecast attainment is below Y%); save it with an optimistic update and roll back on failure.
Stretch goals (optional)
None of these are required. They're here so you can show range if you have time:
A live mode where the data updates on a timer or stream, animating changes without losing the user's current selection.
A virtualised dense table in the analyst view that stays smooth at full data volume.
The assistant aware of context: answering questions about whatever the dashboard is currently showing.
A command palette (cmd-K) to jump to any market or product.
Storybook stories for your core components.

A note on the AI backend: please read
You are not being evaluated on AI / RAG / LLM backend sophistication. This is a front-end assignment, and the intelligence behind the assistant is meant to be faked.
To keep your time on the surface, we provide a small starter pack you can build on top of:
A canonical dataset (JSON) covering the products, markets, time-series, and KPIs described above.
A set of question → answer fixtures for the assistant, including the awkward cases: a low-confidence answer, an "I can't answer that from this data" abstention, an error, and at least one long response.
A documented streaming event contract (Server-Sent Events: token events plus a final event carrying citations and a confidence value), and an optional ~40-line reference mock endpoint you can drop in.

Concretely, the pack contains data.json, fixtures.json, a CONTRACT.md documenting the event format, and a short reference /api/chat route. Use it as-is, extend it, or roll your own equivalent, but don't rebuild it into a real backend. What we care about is the surface: how it streams, how it cites, how it handles loading / empty / error / partial states, how trustworthy and legible it feels, and the quality of the code behind it.

What to submit
GitHub repo with your code.
A live deployed link is strongly preferred (Vercel, Cloudflare Pages, Netlify, AWS, etc.). Front-ends are easy to deploy and we'd love to click into yours.
README.md covering:
Quick setup instructions.
Architecture overview: component architecture, data flow, and how you split server vs. client state. A simple diagram is great but not required.
Productionising it. The frontend path to production: hitting performance budgets (Core Web Vitals, bundle size, no jank while streaming), client-side observability (RUM / web-vitals, error tracking), resilience and hardening (error boundaries, graceful degradation, and safely rendering the model's output), how it's built / served / cached, and your CI/CD pipeline. Point to anything you actually wired up in the repo.
Front-end approach & decisions. Your choices considered and final picks for: framework / meta-framework; component library & design tokens / system; streaming approach; how you made AI output trustworthy (citations, confidence, AI-vs-authoritative distinction); data-viz library; client & server state management; coordinated views and URL state; forms & validation. Tell us what you weighed and why you chose what you did.
Accessibility. Your approach to WCAG 2.1 AA (keyboard navigation, ARIA, colour / contrast, screen-reader support, reduced motion, and accessible alternatives for charts): what you covered and what you'd add.
Testing: what you tested and how (component, integration, E2E), and what you deliberately skipped.
Key technical decisions you made and why.
Engineering standards you followed, and some you skipped.
How you used AI tools in your development process: your workflow, any templates or sub-agents, your do's and don'ts, and how you keep it repeatable and make sure the code matches your standard.
What you'd do differently with more time.
Note: we need your thoughts, not an LLM's direct output.
Screenshots of your application, and a short video walkthrough if time permits.

What we're looking for
Tech stack: React 18+ with TypeScript (non-negotiable), built on Next.js (App Router) or an equivalent meta-framework (Remix, TanStack Start). We expect end-to-end type safety: a typed data contract, typed streaming events, and no any. Choose a stack you can productionise and graduate to an MVP with real users.
Core functionality: a working streaming chat surface with citations and confidence cues, plus a dashboard with drill-down and multi-view visualisation. It should run.
Creativity: in UI / UX design and product thinking. We expect a genuinely well-designed application. Taste matters here.
Your approach and thought process towards: streaming & progressive rendering; evidence / citation & trust surfaces; confidence & uncertainty cues; distinguishing AI output from authoritative content; information hierarchy across audiences; data visualisation (including geospatial and multivariate charts) and its accessibility; coordinated views and shareable URL state; component architecture & design tokens; client & server state; forms & validation; accessibility; performance; observability.
Engineering excellence: clean, readable, well-structured, strongly-typed code that others can understand; sensible component boundaries; tests that hold up; a simple, observable, deployable solution.
AI-assisted development approach: you're encouraged to use AI coding tools (Claude Code, Cursor, GitHub Copilot). We're interested in how you use them (through structured workflows, templates, and review), how you keep it repeatable and maintainable, and your do's and don'ts.

What your build must demonstrate (you pick the tools; we'll be evaluating the choices, so justify them in your README):
Components & styling: a coherent component architecture grounded in a design system / tokens, not ad-hoc CSS.
Data visualisation: a radar / spider chart, a time-series, a geographic (choropleth) map, and one more advanced chart of your choice, each with an accessible alternative; pick charting approaches that fit the data.
State & interaction: a deliberate split between server state (fetching / caching) and client / UI state; coordinated views, where a selection in one filters the others, with the current view reflected in the URL.
Forms & validation: at least one non-trivial, schema-validated form (e.g. upload, configuration, or feedback) with type-safe handling.
Testing: meaningful component / integration tests plus at least one end-to-end happy path.

Tips & notes
Start simple, then enhance. A basic working version with great engineering beats a complex broken one. Get both surfaces working end-to-end before you polish, and treat the stretch goals as genuinely optional.
Don't rebuild the backend. The provided dataset and mock streaming endpoint are all you need; extend them if you like, but don't turn them into a real service. Don't build real auth from scratch either; if you want to show you understand SSO / role-based access at the UI layer, a mock or stub is enough. No data pipelines.
We want your thoughts, not an LLM's output. Your README should reflect your reasoning and judgment about where LLM output is fine and where you need to articulate things yourself.
Not enough time to implement everything? That's okay. Document what you'd add next.

Remember: we value a solid, well-engineered, focused solution a lot more than an over-engineered complex one.
