# Market Operations Console

A front-end console over the canonical starter dataset in [`frontend-assignment-starter-pack/`](./frontend-assignment-starter-pack/README.md).

## Commands

Requires Node 22+ and npm.

| Command                  | What it does                                                                     |
| ------------------------ | -------------------------------------------------------------------------------- |
| `npm ci`                 | Install the locked dependencies                                                  |
| `npm run dev`            | Development server on http://localhost:3000                                      |
| `npm run build`          | Node/Nitro production build into `.output/`                                      |
| `npm start`              | Serve the production build (`PORT` defaults to 3000)                             |
| `npm run lint`           | ESLint (TypeScript and React Hooks rules)                                        |
| `npm run format:check`   | Prettier check (`npm run format` to write)                                       |
| `npm run typecheck`      | Strict TypeScript                                                                |
| `npm run check:contrast` | WCAG AA contrast check for every theme token pair                                |
| `npm test`               | Vitest unit tests                                                                |
| `npm run test:e2e`       | Playwright smoke tests against the production server (run `npm run build` first) |
| `npm run verify`         | All of the above in order                                                        |

Run `npx playwright install chromium` once before the first end-to-end run.

## Stack

React 19 with React Compiler, TanStack Start and Router on Vite, strict TypeScript, Nitro for the Node production server, Zod at the data boundary, and shadcn/ui on Radix with Tailwind CSS v4 ([ADR 0001](./docs/adr/0001-shadcn-ui-on-radix-with-tailwind-tokens.md)).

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

The route checks only the parameter shapes. The dashboard then normalizes them against the dataset ([`dashboard-search.ts`](./src/features/dashboard/dashboard-search.ts)): unknown, malformed or out-of-horizon values are dropped, an incompatible region is replaced by the market's own, defaults are omitted, and the URL is replaced with the normalized form. Drilling down, and changing the view or month, keep the other selections. A breadcrumb moves back up and clears the levels below it, including the product.

Source status and share are shown only for whole markets in the latest month, never for historical months or product slices.

## Theme

Colors are semantic CSS variables in [`src/styles.css`](./src/styles.css) (light theme only; tokens are structured so a dark theme can be added). Besides the shadcn tokens, the theme defines surface/foreground pairs for source status (on track, at risk, off track), calculated variance (positive, negative, zero, unavailable), user alert match, source anomaly and assistant interpretation, plus a five-color chart palette. `npm run check:contrast` enforces 4.5:1 for each text pair and 3:1 for chart marks.
