import { z } from "zod"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Scope } from "@/market-data/metrics"

export type DashboardView = "executive" | "analyst"

/** KPIs the market map can show; revenue is the default and is omitted from the URL. */
export const mapKpis = ["revenue", "growth", "attainment"] as const
export type MapKpi = (typeof mapKpis)[number]

/** Peer comparison compares markets or regions, never a mix; one color and line style per peer. */
export type PeerKind = "market" | "region"
export const MAX_PEERS = 5

export interface PeerSet {
  kind: PeerKind
  /** In dataset order, so each set has one URL. */
  ids: Array<string>
}

function isMapKpi(value: string | undefined): value is MapKpi {
  return mapKpis.some((kpi) => kpi === value)
}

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
  kpi?: Exclude<MapKpi, "revenue">
  /** Comma-separated peer market or region ids. */
  peers?: string
}

const optionalString = z.string().optional().catch(undefined)

/** Shape-only validation; dataset compatibility is checked by `normalizeDashboardSearch`. */
const searchShape = z.object({
  month: optionalString,
  view: optionalString,
  region: optionalString,
  market: optionalString,
  product: optionalString,
  kpi: optionalString,
  peers: optionalString,
})

export function parseDashboardSearch(raw: object): DashboardSearch {
  const parsed = searchShape.parse(raw)
  const search: DashboardSearch = {}
  if (parsed.month !== undefined) search.month = parsed.month
  if (parsed.view === "analyst") search.view = "analyst"
  if (parsed.region !== undefined) search.region = parsed.region
  if (parsed.market !== undefined) search.market = parsed.market
  if (parsed.product !== undefined) search.product = parsed.product
  if (isMapKpi(parsed.kpi) && parsed.kpi !== "revenue") search.kpi = parsed.kpi
  if (parsed.peers !== undefined) search.peers = parsed.peers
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
  if (search.kpi !== undefined) normalized.kpi = search.kpi
  const peers = peersSearch(parsePeers(dataset, search.peers))
  if (peers !== undefined) normalized.peers = peers
  return normalized
}

/**
 * Reads a peer set from the `peers` param. The first known id sets the kind;
 * unknown ids, ids of the other kind, repeats and ids beyond the limit are dropped.
 */
export function parsePeers(
  dataset: Dataset,
  peers: string | undefined
): PeerSet | undefined {
  if (peers === undefined) return undefined
  const entities = { market: dataset.markets, region: dataset.regions }
  let kind: PeerKind | undefined
  const requested = new Set<string>()
  for (const id of peers.split(",")) {
    const idKind = (["market", "region"] as const).find((candidate) =>
      entities[candidate].some((entity) => entity.id === id)
    )
    if (idKind === undefined) continue
    kind ??= idKind
    if (idKind === kind && requested.size < MAX_PEERS) requested.add(id)
  }
  if (kind === undefined) return undefined
  return {
    kind,
    ids: entities[kind]
      .map((entity) => entity.id)
      .filter((id) => requested.has(id)),
  }
}

/** The `peers` URL param for a peer set; an empty set is omitted. */
export function peersSearch(
  peers: PeerSet | undefined
): DashboardSearch["peers"] {
  return peers && peers.ids.length > 0 ? peers.ids.join(",") : undefined
}

export function isNormalized(
  search: DashboardSearch,
  normalized: DashboardSearch
): boolean {
  const keys = [
    "month",
    "view",
    "region",
    "market",
    "product",
    "kpi",
    "peers",
  ] as const
  return keys.every((key) => search[key] === normalized[key])
}

export interface DashboardState {
  period: Period
  view: DashboardView
  scope: Scope
  mapKpi: MapKpi
  peers: PeerSet | undefined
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
    mapKpi: search.kpi ?? "revenue",
    peers: parsePeers(dataset, search.peers),
  }
}

/** The `month` URL param for a period; the latest month is the default and is omitted. */
export function monthSearch(
  dataset: Dataset,
  period: Period
): DashboardSearch["month"] {
  return period === dataset.meta.latestPeriod ? undefined : period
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
