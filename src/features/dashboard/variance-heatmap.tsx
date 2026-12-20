import { Link } from "@tanstack/react-router"
import { FlagIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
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
import {
  formatMonth,
  formatPercent,
  formatShortMonth,
} from "@/market-data/format"
import { monthSearch, scopeSearch } from "./dashboard-search"
import { scopeNames } from "./drill-path"
import {
  STRONG_VARIANCE,
  varianceBands,
  varianceHeatmapData,
} from "./variance-heatmap-data"
import type { KeyboardEvent, ReactNode } from "react"
import type { HeatmapCell, VarianceBand } from "./variance-heatmap-data"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Scope } from "@/market-data/metrics"

// Strong readings invert the variance token pair, so text contrast is unchanged.
const bandClasses: Readonly<Record<VarianceBand, string>> = {
  strongNegative:
    "bg-variance-negative-foreground font-semibold text-variance-negative",
  negative: "bg-variance-negative text-variance-negative-foreground",
  zero: "bg-variance-zero text-variance-zero-foreground",
  positive: "bg-variance-positive text-variance-positive-foreground",
  strongPositive:
    "bg-variance-positive-foreground font-semibold text-variance-positive",
  unavailable:
    "bg-variance-unavailable italic text-variance-unavailable-foreground",
}

function bandLabels(locale: string): Record<VarianceBand, string> {
  const limit = formatPercent(STRONG_VARIANCE, { locale, fractionDigits: 0 })
  return {
    strongNegative: `${limit} or more below forecast`,
    negative: `Below forecast, less than ${limit}`,
    zero: "Exactly on forecast",
    positive: `Above forecast, less than ${limit}`,
    strongPositive: `${limit} or more above forecast`,
    unavailable: "Unavailable: zero forecast",
  }
}

/** Signed variance text; a nonzero value that rounds to 0.0% keeps its sign. */
function cellText(cell: HeatmapCell, locale: string): string {
  if (cell.variance === null) return "n/a"
  return new Intl.NumberFormat(locale, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: cell.variance === 0 ? "never" : "always",
  }).format(cell.variance)
}

interface Position {
  row: number
  col: number
}

interface VarianceHeatmapProps {
  dataset: Dataset
  scope: Scope
  period: Period
  locale: string
}

/**
 * Markets × months forecast variance as a semantic table. It is an ARIA grid:
 * one tab stop, arrow keys move between cells, and Enter opens a cell's market
 * and month on the drill path.
 */
export function VarianceHeatmap({
  dataset,
  scope,
  period,
  locale,
}: VarianceHeatmapProps) {
  const data = varianceHeatmapData(dataset, scope)
  const labels = bandLabels(locale)
  const names = scopeNames(dataset, scope)
  const regionName = dataset.regions.find(
    (region) => region.id === data.regionId
  )?.name
  const place = regionName ? `Markets in ${regionName}` : "All markets"
  const placeInText = regionName ? `markets in ${regionName}` : "all markets"
  const productNote = names.product ? `, ${names.product} only` : ""
  const selectedCol = Math.max(0, data.periods.indexOf(period))
  const selectedRow = data.rows.findIndex(
    (row) => row.market.id === scope.marketId
  )

  // The tab stop follows the user's last focused cell until the selection changes elsewhere.
  const selection: Position = {
    row: Math.max(0, selectedRow),
    col: selectedCol,
  }
  const selectionKey = `${data.regionId}|${scope.marketId}|${period}`
  const [roving, setRoving] = useState({
    key: selectionKey,
    position: selection,
  })
  const active = roving.key === selectionKey ? roving.position : selection
  const setActive = (position: Position) =>
    setRoving({ key: selectionKey, position })
  const tableRef = useRef<HTMLTableElement>(null)

  // Months run oldest to newest, so bring the selected month into view without scrolling the page.
  useEffect(() => {
    const table = tableRef.current
    const container = table?.parentElement
    const header = table?.querySelector<HTMLElement>(
      `thead th:nth-child(${selectedCol + 2})`
    )
    if (!container || !header) return
    container.scrollLeft =
      header.offsetLeft + header.offsetWidth - container.clientWidth / 2
  }, [selectedCol, data.regionId])
  const lastRow = data.rows.length - 1
  const lastCol = data.periods.length - 1
  const focusable: Position = {
    row: Math.min(active.row, lastRow),
    col: Math.min(active.col, lastCol),
  }

  const moveTo = (next: Position) => {
    const target = tableRef.current?.querySelector<HTMLElement>(
      `[data-heatmap-row="${next.row}"][data-heatmap-col="${next.col}"]`
    )
    if (!target) return
    setActive(next)
    target.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const cell =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLElement>("[data-heatmap-row]")
        : null
    if (!cell) return
    const row = Number(cell.dataset.heatmapRow)
    const col = Number(cell.dataset.heatmapCol)
    const toCorner = event.ctrlKey || event.metaKey
    const next: Record<string, Position | undefined> = {
      ArrowRight: { row, col: Math.min(col + 1, lastCol) },
      ArrowLeft: { row, col: Math.max(col - 1, 0) },
      ArrowDown: { row: Math.min(row + 1, lastRow), col },
      ArrowUp: { row: Math.max(row - 1, 0), col },
      Home: toCorner ? { row: 0, col: 0 } : { row, col: 0 },
      End: toCorner ? { row: lastRow, col: lastCol } : { row, col: lastCol },
    }
    const target = next[event.key]
    if (!target) return
    event.preventDefault()
    moveTo(target)
  }

  const counts = new Map<VarianceBand, number>()
  for (const row of data.rows) {
    for (const cell of row.cells) {
      counts.set(cell.band, (counts.get(cell.band) ?? 0) + 1)
    }
  }
  const anomalyCount = data.rows.reduce(
    (total, row) =>
      total + row.cells.filter((cell) => cell.anomalies.length > 0).length,
    0
  )

  return (
    <section aria-labelledby="variance-heatmap-title">
      <Card>
        <CardHeader>
          <CardTitle id="variance-heatmap-title">
            <h3>Forecast variance heatmap</h3>
          </CardTitle>
          <CardDescription>
            Calculated variance, (actual − forecast) / forecast, for{" "}
            {placeInText} in every month{productNote}. A row of negative cells
            is a persistent shortfall; a single one is isolated. Select a cell
            to open its market and month.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p
            id="variance-heatmap-keys"
            className="text-xs text-muted-foreground"
          >
            Keyboard: Tab into the grid, use the arrow keys, Home and End to
            move between cells, and Enter to select one.
          </p>
          <Table
            ref={tableRef}
            role="grid"
            aria-readonly="true"
            aria-describedby="variance-heatmap-keys"
            className="border-separate border-spacing-1 text-xs"
            onKeyDown={onKeyDown}
          >
            {/* The visible card title and description already introduce the table. */}
            <TableCaption className="sr-only">
              Forecast variance by market and month: {place}
              {productNote}. Signs show the direction; flagged cells carry a
              source anomaly.
            </TableCaption>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead
                  scope="col"
                  className="sticky left-0 z-10 bg-card px-2"
                >
                  Market
                </TableHead>
                {data.periods.map((month, index) => (
                  <TableHead
                    key={month}
                    scope="col"
                    className={cn(
                      "h-8 px-1 text-center font-normal",
                      index === selectedCol &&
                        "font-semibold underline decoration-2 underline-offset-4"
                    )}
                  >
                    <time dateTime={month}>
                      {formatShortMonth(month, locale)}
                    </time>
                    {index === selectedCol && (
                      <span className="sr-only"> (selected month)</span>
                    )}
                  </TableHead>
                ))}
                <TableHead scope="col" className="px-2 text-right">
                  Months below forecast
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((row, rowIndex) => (
                <TableRow key={row.market.id} className="hover:bg-transparent">
                  <TableHead
                    scope="row"
                    className="sticky left-0 z-10 bg-card px-2"
                  >
                    {row.market.name}
                  </TableHead>
                  {row.cells.map((cell, colIndex) => {
                    const isSelected =
                      rowIndex === selectedRow && colIndex === selectedCol
                    const isFocusable =
                      rowIndex === focusable.row && colIndex === focusable.col
                    const text = cellText(cell, locale)
                    const anomalyLabel = cell.anomalies
                      .map((anomaly) => `source anomaly, ${anomaly.type}`)
                      .join("; ")
                    return (
                      <TableCell key={cell.period} className="p-0">
                        <Link
                          to="/"
                          search={(prev) => ({
                            ...prev,
                            ...scopeSearch(row.scope),
                            month: monthSearch(dataset, cell.period),
                          })}
                          tabIndex={isFocusable ? 0 : -1}
                          data-heatmap-row={rowIndex}
                          data-heatmap-col={colIndex}
                          data-band={cell.band}
                          aria-label={[
                            `${row.market.name}, ${formatMonth(cell.period, locale)}: ${text} vs forecast, ${labels[cell.band]}`,
                            anomalyLabel,
                            isSelected ? "selected" : "",
                          ]
                            .filter(Boolean)
                            .join("; ")}
                          title={
                            cell.anomalies.length > 0
                              ? cell.anomalies
                                  .map(
                                    (anomaly) =>
                                      `Source anomaly (${anomaly.type}): ${anomaly.note}`
                                  )
                                  .join("\n")
                              : undefined
                          }
                          onFocus={() =>
                            setActive({ row: rowIndex, col: colIndex })
                          }
                          className={cn(
                            "relative flex h-8 min-w-14 scroll-ml-40 items-center justify-center rounded-sm px-1 tabular-nums focus-visible:z-20 focus-visible:ring-3 focus-visible:ring-ring",
                            bandClasses[cell.band],
                            // Drawn outside the cell so it shows on every fill.
                            isSelected
                              ? "z-10 outline-2 outline-offset-2 outline-foreground"
                              : "outline-none"
                          )}
                        >
                          {text}
                          {cell.anomalies.length > 0 && <AnomalyFlag />}
                        </Link>
                      </TableCell>
                    )
                  })}
                  <TableCell className="px-2 text-right tabular-nums">
                    {row.monthsBelowForecast} of {row.monthsAvailable}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <HeatmapLegend
            labels={labels}
            counts={counts}
            anomalyCount={anomalyCount}
          />
        </CardContent>
      </Card>
    </section>
  )
}

/** A source annotation, drawn as its own chip so it never reads as a calculated class. */
function AnomalyFlag() {
  return (
    <span
      aria-hidden="true"
      className="absolute -top-0.5 -right-0.5 flex size-3.5 items-center justify-center rounded-full bg-source-anomaly text-source-anomaly-foreground ring-1 ring-source-anomaly-foreground"
    >
      <FlagIcon className="size-2.5" />
    </span>
  )
}

function HeatmapLegend({
  labels,
  counts,
  anomalyCount,
}: {
  labels: Record<VarianceBand, string>
  counts: Map<VarianceBand, number>
  anomalyCount: number
}) {
  const cellsLabel = (count: number) =>
    `(${count} ${count === 1 ? "cell" : "cells"})`
  return (
    <div className="flex flex-col gap-2">
      <h4 id="variance-heatmap-legend-title" className="text-sm font-medium">
        Legend: calculated forecast variance
      </h4>
      <ul
        aria-labelledby="variance-heatmap-legend-title"
        className="flex flex-wrap gap-x-4 gap-y-2 text-sm"
      >
        {varianceBands.map((band) => (
          <LegendItem
            key={band}
            swatch={
              <span
                className={cn(
                  "inline-flex h-5 w-9 items-center justify-center rounded-sm text-[10px] tabular-nums",
                  bandClasses[band]
                )}
              >
                {legendSample[band]}
              </span>
            }
          >
            {labels[band]}{" "}
            <span className="text-muted-foreground">
              {cellsLabel(counts.get(band) ?? 0)}
            </span>
          </LegendItem>
        ))}
        <LegendItem
          swatch={
            <span className="relative inline-flex h-5 w-9 rounded-sm border border-dashed">
              <AnomalyFlag />
            </span>
          }
        >
          Source anomaly: reported by the source for the whole market, not
          calculated{" "}
          <span className="text-muted-foreground">
            {cellsLabel(anomalyCount)}
          </span>
        </LegendItem>
      </ul>
    </div>
  )
}

const legendSample: Readonly<Record<VarianceBand, string>> = {
  strongNegative: "−",
  negative: "−",
  zero: "0",
  positive: "+",
  strongPositive: "+",
  unavailable: "n/a",
}

function LegendItem({
  swatch,
  children,
}: {
  swatch: ReactNode
  children: ReactNode
}) {
  return (
    <li className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="inline-flex shrink-0">
        {swatch}
      </span>
      <span>{children}</span>
    </li>
  )
}
