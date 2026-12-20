import {
  COVERED_STROKE,
  MAP_HEIGHT,
  MAP_WIDTH,
  NO_COVERAGE_FILL,
  NO_COVERAGE_STROKE,
  OUTSIDE_FILL,
  UNAVAILABLE_FILL,
} from "./market-map-data"
import { countryForMarket, countryShapes } from "./market-map-geometry"
import type { MarketMapData, MarketReading } from "./market-map-data"
import type { Scope } from "@/market-data/metrics"

interface MarketMapShapesProps {
  data: MarketMapData
  kpiLabel: string
  monthLabel: string
  regionName: string | undefined
  onOpenMarket: (scope: Scope) => void
}

/**
 * The choropleth drawing. It carries the world geometry and its projection,
 * so it is split from the rest of the map card and loaded on demand.
 */
export function MarketMapShapes({
  data,
  kpiLabel,
  monthLabel,
  regionName,
  onOpenMarket,
}: MarketMapShapesProps) {
  const readingByCountry = new Map<string, MarketReading>()
  for (const reading of data.readings) {
    const country = countryForMarket(reading.market)
    if (country?.id !== undefined) readingByCountry.set(country.id, reading)
  }
  const outsideCountries = new Set(
    data.outsideScope.flatMap((market) => countryForMarket(market)?.id ?? [])
  )
  const coveredShapes = countryShapes.filter(
    (country) => country.id !== undefined && readingByCountry.has(country.id)
  )
  const contextShapes = countryShapes.filter(
    (country) => country.id === undefined || !readingByCountry.has(country.id)
  )

  return (
    <svg
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      role="img"
      aria-labelledby="market-map-svg-title market-map-svg-desc"
      className="h-auto w-full"
    >
      <title id="market-map-svg-title">
        {`Choropleth map of ${kpiLabel.toLowerCase()} by market, ${monthLabel}`}
      </title>
      <desc id="market-map-svg-desc">
        {`${data.readings.length} covered markets are shaded by class; countries the dataset does not cover are plain. The table "Markets on the map" lists the same values and links.`}
      </desc>
      <g>
        {contextShapes.map((country, index) => {
          const isOutside =
            country.id !== undefined && outsideCountries.has(country.id)
          return (
            <path
              key={country.id ?? `unnamed-${index}`}
              d={country.path}
              fill={isOutside ? OUTSIDE_FILL : NO_COVERAGE_FILL}
              stroke={isOutside ? COVERED_STROKE : NO_COVERAGE_STROKE}
              strokeWidth={0.75}
              strokeDasharray={isOutside ? "3 2" : undefined}
              vectorEffect="non-scaling-stroke"
            >
              <title>
                {isOutside
                  ? `${country.name}: outside ${regionName}`
                  : `${country.name}: not covered by the dataset`}
              </title>
            </path>
          )
        })}
      </g>
      <g>
        {coveredShapes.map((country) => {
          const reading = readingByCountry.get(country.id ?? "")
          if (!reading) return null
          return (
            <path
              key={country.id}
              d={country.path}
              data-market-id={reading.market.id}
              fill={reading.band?.color ?? UNAVAILABLE_FILL}
              stroke={COVERED_STROKE}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              className="cursor-pointer hover:stroke-[2.5]"
              onClick={() => onOpenMarket(reading.scope)}
            >
              <title>{`${reading.market.name}: ${reading.formattedValue} (${reading.band?.label ?? "unavailable"})`}</title>
            </path>
          )
        })}
      </g>
    </svg>
  )
}
