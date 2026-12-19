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
  formatCurrency,
  formatMonth,
  formatNumber,
  formatPercent,
} from "@/market-data/format"
import {
  marketSourceSnapshot,
  scopeBreakdown,
  scopeSummary,
} from "@/market-data/metrics"
import { DrillLink, breakdownTitle, scopeLabel } from "./drill-path"
import {
  CalculatedChange,
  SourceStatusBadge,
  UnavailableValue,
} from "./metric-indicators"
import type { ReactNode } from "react"
import type { Dataset, Period } from "@/market-data/dataset"
import type {
  BreakdownRow,
  Ratio,
  Scope,
  ScopeSummary,
} from "@/market-data/metrics"

interface AnalystViewProps {
  dataset: Dataset
  scope: Scope
  period: Period
  locale: string
}

/** Dense, exact figures for the current scope and its next drill level. */
export function AnalystView({
  dataset,
  scope,
  period,
  locale,
}: AnalystViewProps) {
  const { currency } = dataset.meta
  const summary = scopeSummary(dataset, scope, period)
  const breakdown = scopeBreakdown(dataset, scope, period)
  const label = scopeLabel(dataset, scope)
  const monthLabel = formatMonth(period, locale)
  const money = (amount: number) => formatCurrency(amount, { currency, locale })

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="scope-metrics-title">
        <Card>
          <CardHeader>
            <CardTitle id="scope-metrics-title">
              <h3>Scope metrics</h3>
            </CardTitle>
            <CardDescription>
              {label}, {monthLabel}. Exact values in source {currency}; ratios
              are calculated from summed facts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
              <Metric term="Actual revenue">
                {money(summary.totals.actual)}
              </Metric>
              <Metric term="Forecast revenue">
                {money(summary.totals.forecast)}
              </Metric>
              <Metric term="Prior-year revenue">
                {money(summary.totals.priorYear)}
              </Metric>
              <Metric term="Units">
                {formatNumber(summary.totals.units, locale)}
              </Metric>
              <Metric term="Growth vs prior year">
                <CalculatedChange
                  ratio={summary.growth}
                  comparison="YoY"
                  locale={locale}
                />
              </Metric>
              <Metric term="Forecast attainment">
                <RatioValue ratio={summary.attainment} locale={locale} />
              </Metric>
              <Metric term="Variance vs forecast">
                <CalculatedChange
                  ratio={summary.variance}
                  comparison="vs forecast"
                  locale={locale}
                  fractionDigits={2}
                />
              </Metric>
              <Metric term="Source status">
                <ScopeSourceStatus
                  dataset={dataset}
                  scope={scope}
                  period={period}
                  counts={summary.statusCounts}
                />
              </Metric>
            </dl>
          </CardContent>
        </Card>
      </section>

      {breakdown.length > 0 ? (
        <BreakdownTable
          title={breakdownTitle(dataset, scope)}
          caption={`${breakdownTitle(dataset, scope)}, ${monthLabel}${scope.productId ? `, ${label} only` : ""}. Select a name to drill down.`}
          rows={breakdown}
          dataset={dataset}
          period={period}
          locale={locale}
          money={money}
        />
      ) : (
        <MonthlyHistoryTable
          dataset={dataset}
          scope={scope}
          period={period}
          label={label}
          locale={locale}
          money={money}
        />
      )}
    </div>
  )
}

function Metric({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{term}</dt>
      <dd className="font-medium tabular-nums">{children}</dd>
    </div>
  )
}

function RatioValue({ ratio, locale }: { ratio: Ratio; locale: string }) {
  if (ratio === null) return <UnavailableValue />
  return <>{formatPercent(ratio, { locale, fractionDigits: 2 })}</>
}

function ScopeSourceStatus({
  dataset,
  scope,
  period,
  counts,
}: {
  dataset: Dataset
  scope: Scope
  period: Period
  counts: ScopeSummary["statusCounts"]
}) {
  if (scope.marketId !== undefined) {
    return (
      <MarketSourceStatus
        dataset={dataset}
        marketId={scope.marketId}
        productId={scope.productId}
        period={period}
      />
    )
  }
  if (!counts.available) return <UnavailableValue reason={counts.reason} />
  return (
    <>
      {counts.value.atRisk} at risk, {counts.value.offTrack} off track
    </>
  )
}

function MarketSourceStatus({
  dataset,
  marketId,
  productId,
  period,
  showReason = true,
}: {
  dataset: Dataset
  marketId: string
  productId: string | undefined
  period: Period
  showReason?: boolean
}) {
  const source = marketSourceSnapshot(dataset, marketId, period, productId)
  if (!source.available) {
    return <UnavailableValue reason={showReason ? source.reason : undefined} />
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <SourceStatusBadge status={source.value.status} />
      <span>share {source.value.sharePct}%</span>
    </span>
  )
}

function BreakdownTable({
  title,
  caption,
  rows,
  dataset,
  period,
  locale,
  money,
}: {
  title: string
  caption: string
  rows: Array<BreakdownRow>
  dataset: Dataset
  period: Period
  locale: string
  money: (amount: number) => string
}) {
  const showStatus = rows[0]?.level === "market"
  const statusSnapshot = showStatus
    ? marketSourceSnapshot(dataset, rows[0].id, period, rows[0].scope.productId)
    : undefined
  const statusNote =
    statusSnapshot?.available === false ? ` ${statusSnapshot.reason}.` : ""
  return (
    <section aria-labelledby="scope-breakdown-title">
      <Card>
        <CardHeader>
          <CardTitle id="scope-breakdown-title">
            <h3>{title}</h3>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableCaption>
              {caption}
              {statusNote}
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Name</TableHead>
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
                {showStatus && <TableHead scope="col">Source status</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableHead scope="row">
                    <DrillLink scope={row.scope}>{row.name}</DrillLink>
                  </TableHead>
                  <FactCells
                    totals={row.totals}
                    locale={locale}
                    money={money}
                  />
                  <RatioCells row={row} locale={locale} />
                  {showStatus && (
                    <TableCell>
                      <MarketSourceStatus
                        dataset={dataset}
                        marketId={row.id}
                        productId={row.scope.productId}
                        period={period}
                        showReason={false}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  )
}

function MonthlyHistoryTable({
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
    <section aria-labelledby="monthly-history-title">
      <Card>
        <CardHeader>
          <CardTitle id="monthly-history-title">
            <h3>Monthly history</h3>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableCaption>
              {label} by month, newest first. The selected month is marked.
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
                    aria-current={isSelected ? "date" : undefined}
                    data-state={isSelected ? "selected" : undefined}
                  >
                    <TableHead scope="row">
                      <time dateTime={row.period}>
                        {formatMonth(row.period, locale)}
                      </time>
                      {isSelected && " (selected)"}
                    </TableHead>
                    <FactCells
                      totals={row.totals}
                      locale={locale}
                      money={money}
                    />
                    <RatioCells row={row} locale={locale} />
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  )
}

function FactCells({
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

function RatioCells({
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
