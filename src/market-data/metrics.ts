import type { Dataset, Period } from "./dataset"

export interface FactTotals {
  actual: number
  forecast: number
  priorYear: number
  units: number
}

/** A derived ratio; `null` means unavailable (its denominator is zero). */
export type Ratio = number | null

export type SourceStatus = Dataset["markets"][number]["kpis"]["status"]

/**
 * A source fact that only exists for some months. Source status and share are
 * published for the latest month only and must not be read as history.
 */
export type SourceFact<T> =
  { available: true; value: T } | { available: false; reason: string }

/**
 * A position on the drill path: portfolio, region, market or a product within
 * a market. A product without a market filters the portfolio or region.
 */
export interface Scope {
  regionId?: string
  marketId?: string
  productId?: string
}

export interface StatusCounts {
  atRisk: number
  offTrack: number
}

function marketsInScope(dataset: Dataset, scope: Scope) {
  return dataset.markets.filter(
    (market) =>
      (scope.marketId === undefined || market.id === scope.marketId) &&
      (scope.regionId === undefined || market.regionId === scope.regionId)
  )
}

function sumFacts(dataset: Dataset, period: Period, scope: Scope): FactTotals {
  const marketIds = new Set(
    marketsInScope(dataset, scope).map((market) => market.id)
  )
  const totals: FactTotals = { actual: 0, forecast: 0, priorYear: 0, units: 0 }
  for (const row of dataset.series) {
    if (row.period !== period) continue
    if (!marketIds.has(row.marketId)) continue
    if (scope.productId !== undefined && row.productId !== scope.productId) {
      continue
    }
    totals.actual += row.actual
    totals.forecast += row.forecast
    totals.priorYear += row.priorYear
    totals.units += row.units
  }
  return totals
}

function ratio(numerator: number, denominator: number): Ratio {
  return denominator === 0 ? null : numerator / denominator
}

function yearOnYearGrowth(totals: FactTotals): Ratio {
  return ratio(totals.actual - totals.priorYear, totals.priorYear)
}

function latestOnly<T>(
  dataset: Dataset,
  period: Period,
  read: () => T
): SourceFact<T> {
  if (period !== dataset.meta.latestPeriod) {
    return {
      available: false,
      reason: "Source status and share are reported for the latest month only",
    }
  }
  return { available: true, value: read() }
}

function countStatuses(
  markets: ReadonlyArray<Dataset["markets"][number]>
): StatusCounts {
  const counts: StatusCounts = { atRisk: 0, offTrack: 0 }
  for (const market of markets) {
    if (market.kpis.status === "at_risk") counts.atRisk += 1
    if (market.kpis.status === "off_track") counts.offTrack += 1
  }
  return counts
}

const productSliceStatus = {
  available: false,
  reason: "Source status is reported for whole markets, not product slices",
} as const

/** A market's source status and share; never attributed to a product slice. */
export function marketSourceSnapshot(
  dataset: Dataset,
  marketId: string,
  period: Period,
  productId?: string
): SourceFact<{ status: SourceStatus; sharePct: number }> {
  const market = dataset.markets.find((candidate) => candidate.id === marketId)
  if (!market) throw new Error(`Unknown market "${marketId}"`)
  if (productId !== undefined) return productSliceStatus
  return latestOnly(dataset, period, () => ({
    status: market.kpis.status,
    sharePct: market.kpis.sharePct,
  }))
}

export interface ScopeSummary {
  period: Period
  totals: FactTotals
  /** (actual − prior year) / prior year */
  growth: Ratio
  /** actual / forecast */
  attainment: Ratio
  /** (actual − forecast) / forecast */
  variance: Ratio
  /** Source status flags of the markets in scope. */
  statusCounts: SourceFact<StatusCounts>
}

function summarize(period: Period, totals: FactTotals) {
  return {
    period,
    totals,
    growth: yearOnYearGrowth(totals),
    attainment: ratio(totals.actual, totals.forecast),
    variance: ratio(totals.actual - totals.forecast, totals.forecast),
  }
}

/** Calculated measures for any drill-path scope, summing facts before deriving ratios. */
export function scopeSummary(
  dataset: Dataset,
  scope: Scope,
  period: Period
): ScopeSummary {
  return {
    ...summarize(period, sumFacts(dataset, period, scope)),
    statusCounts:
      scope.productId === undefined
        ? latestOnly(dataset, period, () =>
            countStatuses(marketsInScope(dataset, scope))
          )
        : productSliceStatus,
  }
}

export type PortfolioSummary = ScopeSummary

export function portfolioSummary(
  dataset: Dataset,
  period: Period
): PortfolioSummary {
  return scopeSummary(dataset, {}, period)
}

export type ScopeLevel = "region" | "market" | "product"

export interface BreakdownRow {
  level: ScopeLevel
  id: string
  name: string
  /** The scope this row drills into. */
  scope: Scope
  totals: FactTotals
  growth: Ratio
  attainment: Ratio
  variance: Ratio
}

/**
 * The next level down the drill path: regions of the portfolio, markets of a
 * region, products of a market. A product scope has no children.
 */
export function scopeBreakdown(
  dataset: Dataset,
  scope: Scope,
  period: Period
): Array<BreakdownRow> {
  const row = (
    level: ScopeLevel,
    entity: { id: string; name: string },
    childScope: Scope
  ): BreakdownRow => ({
    level,
    id: entity.id,
    name: entity.name,
    scope: childScope,
    ...summarize(period, sumFacts(dataset, period, childScope)),
  })
  const { productId } = scope

  if (scope.marketId !== undefined) {
    if (productId !== undefined) return []
    return dataset.products.map((product) =>
      row("product", product, { ...scope, productId: product.id })
    )
  }
  if (scope.regionId !== undefined) {
    return marketsInScope(dataset, scope).map((market) =>
      row("market", market, {
        regionId: market.regionId,
        marketId: market.id,
        ...(productId === undefined ? {} : { productId }),
      })
    )
  }
  return dataset.regions.map((region) =>
    row("region", region, {
      regionId: region.id,
      ...(productId === undefined ? {} : { productId }),
    })
  )
}

export interface MarketMove {
  regionId: string
  marketId: string
  marketName: string
  actual: number
  priorYear: number
  /** Calculated year-on-year growth; always available for a ranked mover. */
  growth: number
}

export interface TopMovers {
  gainers: Array<MarketMove>
  decliners: Array<MarketMove>
}

/** Markets with the largest calculated year-on-year growth and decline in a month. */
export function topMovers(
  dataset: Dataset,
  period: Period,
  limit: number,
  scope: Scope = {}
): TopMovers {
  const moves: Array<MarketMove> = []
  for (const market of marketsInScope(dataset, scope)) {
    const totals = sumFacts(dataset, period, {
      ...scope,
      marketId: market.id,
    })
    const growth = yearOnYearGrowth(totals)
    if (growth === null) continue
    moves.push({
      regionId: market.regionId,
      marketId: market.id,
      marketName: market.name,
      actual: totals.actual,
      priorYear: totals.priorYear,
      growth,
    })
  }
  return {
    gainers: moves
      .filter((move) => move.growth > 0)
      .sort((a, b) => b.growth - a.growth)
      .slice(0, limit),
    decliners: moves
      .filter((move) => move.growth < 0)
      .sort((a, b) => a.growth - b.growth)
      .slice(0, limit),
  }
}

export interface TrendPoint {
  period: Period
  actual: number
  forecast: number
  priorYear: number
}

/** Actual, forecast and prior-year revenue of a scope for every available month. */
export function scopeTrend(
  dataset: Dataset,
  scope: Scope = {}
): Array<TrendPoint> {
  return dataset.meta.periods.map((period) => {
    const { actual, forecast, priorYear } = sumFacts(dataset, period, scope)
    return { period, actual, forecast, priorYear }
  })
}

export interface CitedAnomaly {
  marketId: string
  marketName: string
  period: Period
  type: string
  note: string
}

/** Anomalies annotated by the source for the markets in scope, in chronological order. Not calculated. */
export function sourceAnomalies(
  dataset: Dataset,
  scope: Scope = {}
): Array<CitedAnomaly> {
  return marketsInScope(dataset, scope)
    .flatMap((market) =>
      market.kpis.anomalies.map((anomaly) => ({
        marketId: market.id,
        marketName: market.name,
        ...anomaly,
      }))
    )
    .sort((a, b) => a.period.localeCompare(b.period))
}
