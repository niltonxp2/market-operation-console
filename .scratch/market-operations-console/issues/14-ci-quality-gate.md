# 14: Running the quality gate on every push in CI

**What to build:** Every push and pull request runs the same checks an evaluator runs locally (`npm run verify`), so a reviewer can see the submission is green without cloning it. The assignment asks for a CI/CD pipeline to be described in the README and to "point to anything you actually wired up"; the repo has no CI configuration today (`.github/` does not exist).

**Blocked by:** None (can start immediately)

**Status:** done

- [x] A GitHub Actions workflow runs on push and pull request on Node 22, with `npm ci` and a cached npm store.
- [x] It runs lint, format check, typecheck, contrast check, Vitest, the production build and the Playwright suite against the production server (installing Chromium with its dependencies), with `CI=true` so Playwright never reuses a stale server.
- [x] On failure the Playwright HTML report and traces are uploaded as artifacts.
- [x] Jobs are ordered so cheap checks fail fast before the build and E2E run.
- [x] The README's Commands section links the workflow.
