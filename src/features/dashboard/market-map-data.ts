import { formatCurrency, formatPercent } from "@/market-data/format"
import { scopeSummary } from "@/market-data/metrics"
import type { MapKpi } from "./dashboard-search"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Scope } from "@/market-data/metrics"

type Market = Dataset["markets"][number]

/** The map's SVG viewBox; the drawing loads on demand, so the layout reserves this ratio. */
export const MAP_WIDTH = 960
export const MAP_HEIGHT = 470

export const UNAVAILABLE_PATTERN_ID = "market-map-unavailable"
export const UNAVAILABLE_FILL = `url(#${UNAVAILABLE_PATTERN_ID})`
export const COVERED_STROKE = "var(--map-covered-stroke)"
export const OUTSIDE_FILL = "var(--map-outside-scope)"
export const NO_COVERAGE_FILL = "var(--map-no-coverage)"
export const NO_COVERAGE_STROKE = "var(--map-no-coverage-stroke)"

export const mapKpiLabels: Readonly<Record<MapKpi, string>> = {
  revenue: "Revenue",
  growth: "Growth vs prior year",
  attainment: "Forecast attainment",
}

/** A legend class; `color` is a theme token. */
export interface MapBand {
  key: string
  label: string
  color: string
}

export interface MarketReading {
  market: Market
  /** The scope a selection opens: the market, keeping the product filter. */
  scope: Scope
  /** The selected KPI; `null` when its denominator is zero. */
  value: number | null
  formattedValue: string
  /** `null` when the value is unavailable. */
  band: MapBand | null
}

export interface MarketMapData {
  kpi: MapKpi
  bands: Array<MapBand>
  /** Markets in the current scope, in dataset order. */
  readings: Array<MarketReading>
  /** Dataset markets outside the current region; shown, but not compared. */
  outsideScope: Array<Market>
}

interface FormatOptions {
  locale: string
  currency: string
}

const DIVERGING_THRESHOLD = 0.05

const divergingKeys = [
  "strongNegative",
  "negative",
  "zero",
  "positive",
  "strongPositive",
] as const

type DivergingKey = (typeof divergingKeys)[number]

const divergingColors: Readonly<Record<DivergingKey, string>> = {
  strongNegative: "var(--map-diverging-strong-negative)",
  negative: "var(--map-diverging-negative)",
  zero: "var(--map-diverging-zero)",
  positive: "var(--map-diverging-positive)",
  strongPositive: "var(--map-diverging-strong-positive)",
}

const sequentialColors = [
  "var(--map-sequential-1)",
  "var(--map-sequential-2)",
  "var(--map-sequential-3)",
  "var(--map-sequential-4)",
  "var(--map-sequential-5)",
] as const

function divergingLabels(
  kpi: Exclude<MapKpi, "revenue">,
  locale: string
): Record<DivergingKey, string> {
  const limit = formatPercent(DIVERGING_THRESHOLD, {
    locale,
    fractionDigits: 0,
  })
  if (kpi === "growth") {
    return {
      strongNegative: `Down more than ${limit} YoY`,
      negative: `Down ${limit} or less YoY`,
      zero: "No change YoY",
      positive: `Up ${limit} or less YoY`,
      strongPositive: `Up more than ${limit} YoY`,
    }
  }
  return {
    strongNegative: `More than ${limit} below forecast`,
    negative: `${limit} or less below forecast`,
    zero: "Exactly on forecast",
    positive: `${limit} or less above forecast`,
    strongPositive: `More than ${limit} above forecast`,
  }
}

function divergingKey(deviation: number): DivergingKey {
  if (deviation < -DIVERGING_THRESHOLD) return "strongNegative"
  if (deviation < 0) return "negative"
  if (deviation === 0) return "zero"
  if (deviation <= DIVERGING_THRESHOLD) return "positive"
  return "strongPositive"
}

/** The smallest "nice" step (1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 × 10ⁿ) at least `raw`. */
export function niceStep(raw: number): number {
  if (raw <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const multiple = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(
    (candidate) => candidate * magnitude >= raw
  )
  return (multiple ?? 10) * magnitude
}

/** Five equal revenue classes from zero up to the largest value in view. */
function revenueBands(max: number, { locale, currency }: FormatOptions) {
  const step = niceStep(max / sequentialColors.length)
  // Class bounds are round numbers, so "800K" rather than "800.0K".
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "code",
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format
  const bands = sequentialColors.map((color, index): MapBand => {
    const low = money(index * step)
    const high = money((index + 1) * step)
    const label =
      index === 0
        ? `Under ${high}`
        : index === sequentialColors.length - 1
          ? `${low} or more`
          : `${low} to under ${high}`
    return { key: `revenue-${index + 1}`, label, color }
  })
  const bandFor = (value: number) =>
    bands[Math.min(bands.length - 1, Math.floor(value / step))]
  return { bands, bandFor }
}

/**
 * Classifies the markets in scope by the selected KPI for the market map.
 * Ratios come from summed facts; an unavailable ratio stays unclassified
 * rather than falling into a zero band.
 */
export function marketMapData(
  dataset: Dataset,
  scope: Scope,
  period: Period,
  kpi: MapKpi,
  format: FormatOptions
): MarketMapData {
  const inScope = dataset.markets.filter(
    (market) =>
      scope.regionId === undefined || market.regionId === scope.regionId
  )
  const outsideScope = dataset.markets.filter(
    (market) => !inScope.includes(market)
  )
  const summaries = inScope.map((market) => {
    const marketScope: Scope = {
      regionId: market.regionId,
      marketId: market.id,
      ...(scope.productId === undefined ? {} : { productId: scope.productId }),
    }
    return {
      market,
      scope: marketScope,
      summary: scopeSummary(dataset, marketScope, period),
    }
  })

  if (kpi === "revenue") {
    const max = Math.max(0, ...summaries.map((s) => s.summary.totals.actual))
    const { bands, bandFor } = revenueBands(max, format)
    return {
      kpi,
      bands,
      outsideScope,
      readings: summaries.map(({ market, scope: marketScope, summary }) => {
        const value = summary.totals.actual
        return {
          market,
          scope: marketScope,
          value,
          formattedValue: formatCurrency(value, {
            currency: format.currency,
            locale: format.locale,
          }),
          band: bandFor(value),
        }
      }),
    }
  }

  const labels = divergingLabels(kpi, format.locale)
  const bandOf = (key: DivergingKey): MapBand => ({
    key,
    label: labels[key],
    color: divergingColors[key],
  })
  return {
    kpi,
    bands: divergingKeys.map(bandOf),
    outsideScope,
    readings: summaries.map(({ market, scope: marketScope, summary }) => {
      const value = kpi === "growth" ? summary.growth : summary.attainment
      // Attainment is classified by variance so 100% is exactly zero, free of rounding.
      const deviation = kpi === "growth" ? summary.growth : summary.variance
      return {
        market,
        scope: marketScope,
        value,
        formattedValue:
          value === null
            ? "Unavailable"
            : kpi === "growth"
              ? `${formatPercent(value, { locale: format.locale, signed: true })} YoY`
              : formatPercent(value, {
                  locale: format.locale,
                  fractionDigits: 2,
                }),
        band: deviation === null ? null : bandOf(divergingKey(deviation)),
      }
    }),
  }
}
