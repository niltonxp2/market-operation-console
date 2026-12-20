import { scopeSummary, sourceAnomalies } from "@/market-data/metrics"
import type { Dataset, Period } from "@/market-data/dataset"
import type { CitedAnomaly, Ratio, Scope } from "@/market-data/metrics"

type Market = Dataset["markets"][number]

/** Variance at or beyond this magnitude is a strong reading. */
export const STRONG_VARIANCE = 0.05

export const varianceBands = [
  "strongNegative",
  "negative",
  "zero",
  "positive",
  "strongPositive",
  "unavailable",
] as const

export type VarianceBand = (typeof varianceBands)[number]

/** Classes a calculated forecast variance; a zero denominator is unavailable, never zero. */
export function varianceBand(variance: Ratio): VarianceBand {
  if (variance === null) return "unavailable"
  if (variance === 0) return "zero"
  if (variance <= -STRONG_VARIANCE) return "strongNegative"
  if (variance >= STRONG_VARIANCE) return "strongPositive"
  return variance < 0 ? "negative" : "positive"
}

export interface HeatmapCell {
  period: Period
  /** (actual − forecast) / forecast; `null` when the forecast is zero. */
  variance: Ratio
  band: VarianceBand
  /** Anomalies the source annotated for the whole market in this month. */
  anomalies: Array<CitedAnomaly>
}

export interface HeatmapRow {
  market: Market
  /** The scope a cell selection opens: the market, keeping the product filter. */
  scope: Scope
  cells: Array<HeatmapCell>
  /** Months with a calculated variance below zero. */
  monthsBelowForecast: number
  /** Months with an available variance. */
  monthsAvailable: number
}

export interface VarianceHeatmapData {
  /** The region whose markets are compared; `undefined` for the whole portfolio. */
  regionId: string | undefined
  periods: Array<Period>
  rows: Array<HeatmapRow>
}

/**
 * Calculated forecast variance of every market × month in the current
 * portfolio or region. At market scope the market's region is shown so the
 * selected observation stays in context. A product filter narrows each cell
 * to that product; source anomalies still describe the whole market.
 */
export function varianceHeatmapData(
  dataset: Dataset,
  scope: Scope
): VarianceHeatmapData {
  const regionId =
    scope.marketId === undefined
      ? scope.regionId
      : dataset.markets.find((market) => market.id === scope.marketId)?.regionId
  const { periods } = dataset.meta
  const rows = dataset.markets
    .filter((market) => regionId === undefined || market.regionId === regionId)
    .map((market): HeatmapRow => {
      const marketScope: Scope = {
        regionId: market.regionId,
        marketId: market.id,
        ...(scope.productId === undefined
          ? {}
          : { productId: scope.productId }),
      }
      const anomalies = sourceAnomalies(dataset, { marketId: market.id })
      const cells = periods.map((period): HeatmapCell => {
        const { variance } = scopeSummary(dataset, marketScope, period)
        return {
          period,
          variance,
          band: varianceBand(variance),
          anomalies: anomalies.filter((anomaly) => anomaly.period === period),
        }
      })
      const available = cells.flatMap((cell) =>
        cell.variance === null ? [] : [cell.variance]
      )
      return {
        market,
        scope: marketScope,
        cells,
        monthsBelowForecast: available.filter((variance) => variance < 0)
          .length,
        monthsAvailable: available.length,
      }
    })
  return { regionId, periods: [...periods], rows }
}
