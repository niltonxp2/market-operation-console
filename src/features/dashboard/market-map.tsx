import { useNavigate } from "@tanstack/react-router"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { formatMonth } from "@/market-data/format"
import { mapKpis, scopeSearch } from "./dashboard-search"
import { DrillLink, scopeLabel, scopeNames } from "./drill-path"
import { mapKpiLabels, marketMapData } from "./market-map-data"
import {
  MAP_HEIGHT,
  MAP_WIDTH,
  countryForMarket,
  countryShapes,
} from "./market-map-geometry"
import type { ReactNode } from "react"
import type { MapKpi } from "./dashboard-search"
import type { MapBand, MarketReading } from "./market-map-data"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Scope } from "@/market-data/metrics"

const UNAVAILABLE_PATTERN_ID = "market-map-unavailable"
const UNAVAILABLE_FILL = `url(#${UNAVAILABLE_PATTERN_ID})`
const COVERED_STROKE = "var(--map-covered-stroke)"
const OUTSIDE_FILL = "var(--map-outside-scope)"
const NO_COVERAGE_FILL = "var(--map-no-coverage)"
const NO_COVERAGE_STROKE = "var(--map-no-coverage-stroke)"

const kpiToggleLabels: Readonly<Record<MapKpi, string>> = {
  revenue: "Revenue",
  growth: "Growth",
  attainment: "Attainment",
}

interface MarketMapProps {
  dataset: Dataset
  scope: Scope
  period: Period
  locale: string
  kpi: MapKpi
}

/**
 * A choropleth of the markets in the current portfolio or region scope, with
 * an equivalent table that offers the same drill action to keyboard and
 * assistive-technology users.
 */
export function MarketMap({
  dataset,
  scope,
  period,
  locale,
  kpi,
}: MarketMapProps) {
  const navigate = useNavigate({ from: "/" })
  const { currency } = dataset.meta
  const data = marketMapData(dataset, scope, period, kpi, { locale, currency })
  const kpiLabel = mapKpiLabels[kpi]
  const monthLabel = formatMonth(period, locale)
  const label = scopeLabel(dataset, scope)
  const regionName = scopeNames(dataset, scope).region
  const outsideLabel = regionName
    ? `Market outside ${regionName} (not compared)`
    : undefined
  const hasUnavailable = data.readings.some((reading) => reading.band === null)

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

  const openMarket = (marketScope: Scope) =>
    void navigate({
      search: (prev) => ({ ...prev, ...scopeSearch(marketScope) }),
    })

  return (
    <section aria-labelledby="market-map-title">
      <Card>
        <CardHeader>
          <CardTitle id="market-map-title">
            <h3>Market map</h3>
          </CardTitle>
          <CardDescription>
            {kpiLabel} by market, {label}, {monthLabel}. Select a covered
            country on the map, or a market in the table, to open it.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span id="market-map-kpi-label" className="text-xs font-medium">
              Map KPI
            </span>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              spacing={0}
              aria-labelledby="market-map-kpi-label"
              className="self-start"
              value={kpi}
              onValueChange={(value) => {
                // A single toggle group reports "" when the active item is pressed again.
                const next = mapKpis.find((candidate) => candidate === value)
                if (next === undefined) return
                void navigate({
                  search: (prev) => ({
                    ...prev,
                    kpi: next === "revenue" ? undefined : next,
                  }),
                })
              }}
            >
              {mapKpis.map((option) => (
                <ToggleGroupItem
                  key={option}
                  value={option}
                  aria-label={mapKpiLabels[option]}
                >
                  {kpiToggleLabels[option]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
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
            <defs>
              <pattern
                id={UNAVAILABLE_PATTERN_ID}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="6" height="6" fill="var(--variance-unavailable)" />
                <line
                  y2="6"
                  stroke="var(--variance-unavailable-foreground)"
                  strokeWidth="2"
                />
              </pattern>
            </defs>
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
                    onClick={() => openMarket(reading.scope)}
                  >
                    <title>{`${reading.market.name}: ${reading.formattedValue} (${reading.band?.label ?? "unavailable"})`}</title>
                  </path>
                )
              })}
            </g>
          </svg>

          <MapLegend
            kpiLabel={kpiLabel}
            bands={data.bands}
            readings={data.readings}
            showUnavailable={hasUnavailable}
            outsideLabel={
              data.outsideScope.length > 0 ? outsideLabel : undefined
            }
          />

          <Table>
            <TableCaption>
              Markets on the map: {kpiLabel.toLowerCase()}, {label},{" "}
              {monthLabel}. Select a market to open it. Countries not listed are
              not covered by the dataset.
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Market</TableHead>
                <TableHead scope="col">Region</TableHead>
                <TableHead scope="col" className="text-right">
                  {kpiLabel}
                </TableHead>
                <TableHead scope="col">Map class</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.readings.map((reading) => (
                <TableRow key={reading.market.id}>
                  <TableHead scope="row">
                    <DrillLink scope={reading.scope}>
                      {reading.market.name}
                    </DrillLink>
                  </TableHead>
                  <TableCell>
                    {dataset.regions.find(
                      (region) => region.id === reading.market.regionId
                    )?.name ?? reading.market.regionId}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {reading.formattedValue}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-2">
                      <Swatch
                        fill={reading.band?.color ?? UNAVAILABLE_FILL}
                        stroke={COVERED_STROKE}
                      />
                      {reading.band?.label ?? "Unavailable (zero denominator)"}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  )
}

function MapLegend({
  kpiLabel,
  bands,
  readings,
  showUnavailable,
  outsideLabel,
}: {
  kpiLabel: string
  bands: Array<MapBand>
  readings: Array<MarketReading>
  showUnavailable: boolean
  outsideLabel: string | undefined
}) {
  const countIn = (band: MapBand) =>
    readings.filter((reading) => reading.band?.key === band.key).length
  return (
    <div className="flex flex-col gap-2">
      <h4 id="market-map-legend-title" className="text-sm font-medium">
        Legend: {kpiLabel}
      </h4>
      <ul
        aria-labelledby="market-map-legend-title"
        className="flex flex-wrap gap-x-4 gap-y-2 text-sm"
      >
        {bands.map((band) => {
          const count = countIn(band)
          return (
            <LegendItem
              key={band.key}
              fill={band.color}
              stroke={COVERED_STROKE}
            >
              {band.label}{" "}
              <span className="text-muted-foreground">
                ({count} {count === 1 ? "market" : "markets"})
              </span>
            </LegendItem>
          )
        })}
        {showUnavailable && (
          <LegendItem fill={UNAVAILABLE_FILL} stroke={COVERED_STROKE}>
            Unavailable (zero denominator)
          </LegendItem>
        )}
        {outsideLabel && (
          <LegendItem fill={OUTSIDE_FILL} stroke={COVERED_STROKE} dashed>
            {outsideLabel}
          </LegendItem>
        )}
        <LegendItem fill={NO_COVERAGE_FILL} stroke={NO_COVERAGE_STROKE}>
          Not covered by the dataset (no data, not zero)
        </LegendItem>
      </ul>
    </div>
  )
}

function LegendItem({
  fill,
  stroke,
  dashed = false,
  children,
}: {
  fill: string
  stroke: string
  dashed?: boolean
  children: ReactNode
}) {
  return (
    <li className="inline-flex items-center gap-2">
      <Swatch fill={fill} stroke={stroke} dashed={dashed} />
      <span>{children}</span>
    </li>
  )
}

function Swatch({
  fill,
  stroke,
  dashed = false,
}: {
  fill: string
  stroke: string
  dashed?: boolean
}) {
  return (
    <svg
      width="20"
      height="14"
      viewBox="0 0 20 14"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="0.5"
        y="0.5"
        width="19"
        height="13"
        fill={fill}
        stroke={stroke}
        strokeDasharray={dashed ? "3 2" : undefined}
      />
    </svg>
  )
}
