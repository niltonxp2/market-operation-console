import { lazyWithPreload } from "@/lib/lazy-with-preload"

// Heavy, view-specific code that stays out of the first load. See the
// README's "Performance budget" section for the reasoning and sizes.

/** The world geometry and its projection. */
export const MarketMapShapes = lazyWithPreload(
  () => import("./market-map-shapes"),
  "MarketMapShapes"
)

/** Recharts, shared with the peer comparison radar. */
export const RevenueTrendChart = lazyWithPreload(
  () => import("./revenue-trend-chart"),
  "RevenueTrendChart"
)

/** Analyst-only cards. */
export const VarianceHeatmap = lazyWithPreload(
  () => import("./variance-heatmap"),
  "VarianceHeatmap"
)
export const PeerComparison = lazyWithPreload(
  () => import("./peer-comparison"),
  "PeerComparison"
)

/** Starts loading the analyst-only cards, e.g. when the user reaches for the view. */
export function preloadAnalystCards() {
  void VarianceHeatmap.preload()
  void PeerComparison.preload()
}

/** Loads every section; the server awaits this so its HTML never holds a Skeleton. */
export async function loadAllSections() {
  await Promise.all(
    [MarketMapShapes, RevenueTrendChart, VarianceHeatmap, PeerComparison].map(
      (section) => section.preload()
    )
  )
}

/**
 * Loads the sections the server rendered for a URL. The client entry awaits
 * this before hydrating, so each section hydrates over its server HTML. A
 * section still loading during hydration would otherwise lose that HTML to
 * its Skeleton on any early update, such as the router rewriting a
 * hand-edited URL. Failures are left for the section to retry when it renders.
 */
export async function loadSectionsFor(search: string) {
  const params = new URLSearchParams(search)
  const sections: Array<{ preload: () => Promise<unknown> }> = [
    RevenueTrendChart,
  ]
  if (!params.has("market")) sections.push(MarketMapShapes)
  if (params.get("view") === "analyst") {
    sections.push(VarianceHeatmap, PeerComparison)
  }
  await Promise.allSettled(sections.map((section) => section.preload()))
}
