# 19: Completing the README sections the submission requires

**What to build:** The README covers every section the assignment lists, in the author's own words. It currently covers setup, stack, state ownership, data semantics, each visualization, alerts, the assistant, accessibility, the demo journey and theme. It has no sections for:

- **Productionising**: performance budgets, client observability, resilience and hardening (error boundaries, safely rendering model output), build / serve / cache, and the CI/CD pipeline.
- **Front-end approach & decisions**: options weighed for each listed area, not just final picks. Missing areas include streaming approach, data-viz library alternatives, client vs. server state, and forms & validation.
- **Testing**: what is covered at unit, component and E2E level, and what was deliberately skipped.
- **Key technical decisions**, **Engineering standards followed and skipped**, **How AI tools were used** (workflow, skills/sub-agents, do's and don'ts, how it is kept repeatable) and **What I'd do differently with more time**.
- **Screenshots** of both views and the assistant states, and optionally a short video walkthrough.

**Blocked by:** 14, 15, 16, 18 (so Productionising can point at what is actually wired up)

**Status:** done

- [x] The reasoning sections (decisions, standards, AI workflow, more time). Also prepare a factual inventory (test files and what they cover, scripts, wired-up tooling) and capture screenshots.
- [x] Screenshots are taken from the production build: executive overview, analyst deep-dive, a streaming answer, a cited answer with the evidence sheet, the low-confidence, abstention and error states, and the alert form with a validation error. They are stored under `docs/screenshots/` and referenced from the README.
- [x] Every section heading from the assignment's "README.md covering" list is present.

## Comments

- Reasoning sections were written from an interview with the author (his answers, lightly edited). Factual sections (architecture, productionising, testing inventory) were prepared from the repo. Screenshots and `demo-walkthrough.webm` were captured with Playwright from the production build into `docs/screenshots/`.
