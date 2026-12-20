import { Link } from "@tanstack/react-router"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatMonth, formatNumber, formatPercent } from "@/market-data/format"
import { scopeSummary } from "@/market-data/metrics"
import { monthSearch } from "./dashboard-search"
import { CalculatedChange, UnavailableValue } from "./metric-indicators"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Ratio, Scope, ScopeSummary } from "@/market-data/metrics"

/**
 * Every month of a scope's history, newest first. Each month links to the
 * dashboard for that month, so it is also the chart's keyboard alternative.
 */
export function MonthlyHistoryTable({
  dataset,
  scope,
  period,
  label,
  locale,
  money,
}: {
  dataset: Dataset
  scope: Scope
  period: Period
  label: string
  locale: string
  money: (amount: number) => string
}) {
  const history = [...dataset.meta.periods]
    .reverse()
    .map((month) => scopeSummary(dataset, scope, month))
  return (
    <Table>
      <TableCaption>
        {label} by month in source {dataset.meta.currency}, newest first. The
        selected month is marked; select another month to view it.
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Month</TableHead>
          <TableHead scope="col" className="text-right">
            Actual
          </TableHead>
          <TableHead scope="col" className="text-right">
            Forecast
          </TableHead>
          <TableHead scope="col" className="text-right">
            Prior year
          </TableHead>
          <TableHead scope="col" className="text-right">
            Units
          </TableHead>
          <TableHead scope="col">Growth</TableHead>
          <TableHead scope="col" className="text-right">
            Attainment
          </TableHead>
          <TableHead scope="col">Variance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {history.map((row) => {
          const isSelected = row.period === period
          return (
            <TableRow
              key={row.period}
              data-state={isSelected ? "selected" : undefined}
            >
              <TableHead scope="row">
                {isSelected ? (
                  <span aria-current="date">
                    <time dateTime={row.period}>
                      {formatMonth(row.period, locale)}
                    </time>{" "}
                    (selected)
                  </span>
                ) : (
                  <Link
                    to="/"
                    search={(prev) => ({
                      ...prev,
                      month: monthSearch(dataset, row.period),
                    })}
                    className="rounded-sm font-medium text-primary underline decoration-muted-foreground underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <time dateTime={row.period}>
                      {formatMonth(row.period, locale)}
                    </time>
                  </Link>
                )}
              </TableHead>
              <FactCells totals={row.totals} locale={locale} money={money} />
              <RatioCells row={row} locale={locale} />
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

export function RatioValue({
  ratio,
  locale,
}: {
  ratio: Ratio
  locale: string
}) {
  if (ratio === null) return <UnavailableValue />
  return <>{formatPercent(ratio, { locale, fractionDigits: 2 })}</>
}

export function FactCells({
  totals,
  locale,
  money,
}: {
  totals: ScopeSummary["totals"]
  locale: string
  money: (amount: number) => string
}) {
  return (
    <>
      <TableCell className="text-right tabular-nums">
        {money(totals.actual)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {money(totals.forecast)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {money(totals.priorYear)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatNumber(totals.units, locale)}
      </TableCell>
    </>
  )
}

export function RatioCells({
  row,
  locale,
}: {
  row: Pick<ScopeSummary, "growth" | "attainment" | "variance">
  locale: string
}) {
  return (
    <>
      <TableCell>
        <CalculatedChange ratio={row.growth} comparison="YoY" locale={locale} />
      </TableCell>
      <TableCell className="text-right tabular-nums">
        <RatioValue ratio={row.attainment} locale={locale} />
      </TableCell>
      <TableCell>
        <CalculatedChange
          ratio={row.variance}
          comparison="vs forecast"
          locale={locale}
          fractionDigits={2}
        />
      </TableCell>
    </>
  )
}
