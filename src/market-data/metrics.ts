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

export interface StatusCounts {
  atRisk: number
  offTrack: number
}

export interface PortfolioSummary {
  period: Period
  totals: FactTotals
  /** (actual − prior year) / prior year */
  growth: Ratio
  /** actual / forecast */
  attainment: Ratio
  /** (actual − forecast) / forecast */
  variance: Ratio
  statusCounts: SourceFact<StatusCounts>
}

function sumFacts(
  dataset: Dataset,
  period: Period,
  marketId?: string
): FactTotals {
  const totals: FactTotals = { actual: 0, forecast: 0, priorYear: 0, units: 0 }
  for (const row of dataset.series) {
    if (row.period !== period) continue
    if (marketId !== undefined && row.marketId !== marketId) continue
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

function countStatuses(dataset: Dataset): StatusCounts {
  const counts: StatusCounts = { atRisk: 0, offTrack: 0 }
  for (const market of dataset.markets) {
    if (market.kpis.status === "at_risk") counts.atRisk += 1
    if (market.kpis.status === "off_track") counts.offTrack += 1
  }
  return counts
}

export function marketSourceSnapshot(
  dataset: Dataset,
  marketId: string,
  period: Period
): SourceFact<{ status: SourceStatus; sharePct: number }> {
  const market = dataset.markets.find((candidate) => candidate.id === marketId)
  if (!market) throw new Error(`Unknown market "${marketId}"`)
  return latestOnly(dataset, period, () => ({
    status: market.kpis.status,
    sharePct: market.kpis.sharePct,
  }))
}

export function portfolioRevenue(dataset: Dataset, period: Period): number {
  return sumFacts(dataset, period).actual
}

export function portfolioSummary(
  dataset: Dataset,
  period: Period
): PortfolioSummary {
  const totals = sumFacts(dataset, period)
  return {
    period,
    totals,
    growth: ratio(totals.actual - totals.priorYear, totals.priorYear),
    attainment: ratio(totals.actual, totals.forecast),
    variance: ratio(totals.actual - totals.forecast, totals.forecast),
    statusCounts: latestOnly(dataset, period, () => countStatuses(dataset)),
  }
}

export interface MarketMove {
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
  limit: number
): TopMovers {
  const moves: Array<MarketMove> = []
  for (const market of dataset.markets) {
    const totals = sumFacts(dataset, period, market.id)
    const growth = ratio(totals.actual - totals.priorYear, totals.priorYear)
    if (growth === null) continue
    moves.push({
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

/** Portfolio actual, forecast and prior-year revenue for every available month. */
export function portfolioTrend(dataset: Dataset): Array<TrendPoint> {
  return dataset.meta.periods.map((period) => {
    const { actual, forecast, priorYear } = sumFacts(dataset, period)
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

/** Anomalies annotated by the source, in chronological order. Not calculated. */
export function sourceAnomalies(dataset: Dataset): Array<CitedAnomaly> {
  return dataset.markets
    .flatMap((market) =>
      market.kpis.anomalies.map((anomaly) => ({
        marketId: market.id,
        marketName: market.name,
        ...anomaly,
      }))
    )
    .sort((a, b) => a.period.localeCompare(b.period))
}
