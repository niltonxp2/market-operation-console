import type { Citation } from "./chat-contract"
import type { DashboardSearch } from "@/features/dashboard/dashboard-search"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Scope } from "@/market-data/metrics"

/**
 * Where a citation points in the dataset. A citation resolves only when every
 * identifier it names is canonical and consistent; otherwise it is unresolved
 * and must not open any dashboard scope.
 */
export type CitationTarget =
  | { resolved: true; scope: Scope; period: Period }
  | { resolved: false; reason: string }

function unresolved(reason: string): CitationTarget {
  return { resolved: false, reason }
}

export function resolveCitation(
  dataset: Dataset,
  citation: Citation
): CitationTarget {
  const { marketId, regionId, productId, period } = citation

  if (period === undefined) {
    return unresolved("It does not name a month.")
  }
  if (!dataset.meta.periods.includes(period)) {
    return unresolved("Its month is outside the dataset.")
  }

  const scope: Scope = {}
  if (marketId !== undefined) {
    const market = dataset.markets.find(({ id }) => id === marketId)
    if (!market) return unresolved("Its market is not in the dataset.")
    if (regionId !== undefined && regionId !== market.regionId) {
      return unresolved("Its market and region do not match.")
    }
    scope.regionId = market.regionId
    scope.marketId = market.id
  } else if (regionId !== undefined) {
    if (!dataset.regions.some(({ id }) => id === regionId)) {
      return unresolved("Its region is not in the dataset.")
    }
    scope.regionId = regionId
  }
  if (productId !== undefined) {
    if (!dataset.products.some(({ id }) => id === productId)) {
      return unresolved("Its product is not in the dataset.")
    }
    scope.productId = productId
  }
  return { resolved: true, scope, period }
}

/**
 * The dashboard URL state that shows a resolved citation: its scope and month
 * replace the drill path, product filter and month. Presentation choices (view,
 * map KPI, peer set) are kept because they cannot conflict with the evidence.
 */
export function citationSearch(
  dataset: Dataset,
  target: Extract<CitationTarget, { resolved: true }>,
  current: DashboardSearch
): DashboardSearch {
  const search: DashboardSearch = {}
  if (target.period !== dataset.meta.latestPeriod) search.month = target.period
  if (current.view !== undefined) search.view = current.view
  if (target.scope.regionId !== undefined) search.region = target.scope.regionId
  if (target.scope.marketId !== undefined) search.market = target.scope.marketId
  if (target.scope.productId !== undefined) {
    search.product = target.scope.productId
  }
  if (current.kpi !== undefined) search.kpi = current.kpi
  if (current.peers !== undefined) search.peers = current.peers
  return search
}
