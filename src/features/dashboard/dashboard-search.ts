import { z } from "zod"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Scope } from "@/market-data/metrics"

export type DashboardView = "executive" | "analyst"

/**
 * Shareable dashboard state as it appears in the URL. Defaults (the latest
 * month and the executive view) are omitted so every state has one URL.
 */
export interface DashboardSearch {
  month?: Period
  view?: "analyst"
  region?: string
  market?: string
  product?: string
}

const optionalString = z.string().optional().catch(undefined)

/** Shape-only validation; dataset compatibility is checked by `normalizeDashboardSearch`. */
const searchShape = z.object({
  month: optionalString,
  view: optionalString,
  region: optionalString,
  market: optionalString,
  product: optionalString,
})

export function parseDashboardSearch(raw: object): DashboardSearch {
  const parsed = searchShape.parse(raw)
  const search: DashboardSearch = {}
  if (parsed.month !== undefined) search.month = parsed.month
  if (parsed.view === "analyst") search.view = "analyst"
  if (parsed.region !== undefined) search.region = parsed.region
  if (parsed.market !== undefined) search.market = parsed.market
  if (parsed.product !== undefined) search.product = parsed.product
  return search
}

/**
 * Normalizes URL state against the dataset: unknown or malformed values are
 * dropped, and a market's region always matches the market.
 */
export function normalizeDashboardSearch(
  dataset: Dataset,
  raw: object
): DashboardSearch {
  const search = parseDashboardSearch(raw)
  const normalized: DashboardSearch = {}

  if (
    search.month !== undefined &&
    search.month !== dataset.meta.latestPeriod &&
    dataset.meta.periods.includes(search.month)
  ) {
    normalized.month = search.month
  }
  if (search.view === "analyst") normalized.view = "analyst"

  const market = dataset.markets.find(({ id }) => id === search.market)
  if (market) {
    normalized.region = market.regionId
    normalized.market = market.id
  } else if (dataset.regions.some(({ id }) => id === search.region)) {
    normalized.region = search.region
  }

  if (dataset.products.some(({ id }) => id === search.product)) {
    normalized.product = search.product
  }
  return normalized
}

export function isNormalized(
  search: DashboardSearch,
  normalized: DashboardSearch
): boolean {
  const keys = ["month", "view", "region", "market", "product"] as const
  return keys.every((key) => search[key] === normalized[key])
}

export interface DashboardState {
  period: Period
  view: DashboardView
  scope: Scope
}

/** Resolves normalized URL state to the period, view and scope it selects. */
export function dashboardState(
  dataset: Dataset,
  search: DashboardSearch
): DashboardState {
  return {
    period: search.month ?? dataset.meta.latestPeriod,
    view: search.view ?? "executive",
    scope: {
      regionId: search.region,
      marketId: search.market,
      productId: search.product,
    },
  }
}

/** The drill-path part of the URL for a scope; levels outside the scope are cleared. */
export function scopeSearch(
  scope: Scope
): Pick<DashboardSearch, "region" | "market" | "product"> {
  return {
    region: scope.regionId,
    market: scope.marketId,
    product: scope.productId,
  }
}
