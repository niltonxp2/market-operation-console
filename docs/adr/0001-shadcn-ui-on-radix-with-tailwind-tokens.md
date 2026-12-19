# shadcn/ui on Radix with Tailwind CSS-variable tokens

The console needs many accessible interactive controls: breadcrumbs, view and KPI toggles, month and peer selection, a citation preview, and an alert form. These are built on shadcn/ui (Radix base) with Tailwind CSS v4 and semantic CSS-variable tokens, rather than a packaged component library. shadcn copies accessible Radix-based components into the repo as owned code, so the components and their styling stay under our control. Its theme is plain CSS variables, which carry the domain tokens (status, variance, alert match, interpretation). Its Chart component is a thin layer over Recharts, which is already chosen for trend and radar.

## Considered Options

- **MUI / Ant Design**: rejected. Each brings its own CSS-in-JS styling system and visual identity that would compete with our tokens, needs extra SSR setup with TanStack Start, and adds significant bundle weight.
- **Base UI or React Aria as the shadcn base**: Base UI is shadcn's newer default and React Aria is the strongest on accessibility, but Radix is the most mature base with the widest set of examples.
- **Plain Radix primitives with CSS Modules**: viable and avoids Tailwind, but means hand-building styling and variants that shadcn already provides.

## Consequences

Tailwind becomes the styling layer, so styles are colocated in markup. Generated primitives are owned code: updates come through the shadcn CLI's diff, not a package upgrade.
