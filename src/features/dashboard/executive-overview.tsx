import { cn } from "cn"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  formatCurrency,
  formatMonth,
  formatPercent,
} from "@/market-data/format"
import {
  marketSourceSnapshot,
  scopeBreakdown,
  scopeSummary,
  scopeTrend,
  sourceAnomalies,
  topMovers,
} from "@/market-data/metrics"
import {
  CalculatedChange,
  SourceAnomalyBadge,
  SourceStatusBadge,
  UnavailableValue,
} from "./metric-indicators"
import { DrillLink, breakdownTitle, scopeLabel } from "./drill-path"
import { RevenueTrendChart } from "./revenue-trend-chart"
import type { ReactNode } from "react"
import type { Dataset, Period } from "@/market-data/dataset"
import type { MarketMove, Scope, ScopeSummary } from "@/market-data/metrics"

interface ExecutiveOverviewProps {
  dataset: Dataset
  scope: Scope
  period: Period
  locale: string
}

export function ExecutiveOverview({
  dataset,
  scope,
  period,
  locale,
}: ExecutiveOverviewProps) {
  const { currency } = dataset.meta
  const summary = scopeSummary(dataset, scope, period)
  const breakdown = scopeBreakdown(dataset, scope, period)
  const showMovers = scope.marketId === undefined
  const movers = topMovers(dataset, period, 3, scope)
  const anomalies = sourceAnomalies(dataset, scope)
  const label = scopeLabel(dataset, scope)
  const monthLabel = formatMonth(period, locale)
  const money = (amount: number, compact = false) =>
    formatCurrency(amount, { currency, locale, compact })

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          id="scope-revenue"
          title="Revenue"
          value={money(summary.totals.actual, true)}
          detail={`${money(summary.totals.actual)} actual revenue in ${monthLabel}`}
        />
        <MetricCard
          id="scope-growth"
          title="Growth vs prior year"
          value={
            summary.growth === null ? (
              <UnavailableValue reason="Prior-year revenue is zero" />
            ) : (
              formatPercent(summary.growth, { locale, signed: true })
            )
          }
          detail={`Calculated from ${money(summary.totals.priorYear)} prior-year revenue`}
        />
        <MetricCard
          id="forecast-attainment"
          title="Forecast attainment"
          value={
            summary.attainment === null ? (
              <UnavailableValue reason="Forecast revenue is zero" />
            ) : (
              formatPercent(summary.attainment, { locale, fractionDigits: 2 })
            )
          }
          indicator={
            <CalculatedChange
              ratio={summary.variance}
              comparison="vs forecast"
              locale={locale}
              fractionDigits={2}
            />
          }
          detail={`Calculated: ${money(summary.totals.actual)} actual against ${money(summary.totals.forecast)} forecast`}
        />
        <SourceStatusCard
          dataset={dataset}
          scope={scope}
          period={period}
          counts={summary.statusCounts}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section
          aria-labelledby="scope-trend-title"
          className={cn(
            "lg:col-span-3",
            breakdown.length > 0 && "lg:col-span-2"
          )}
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle id="scope-trend-title">
                <h3>{label} revenue trend</h3>
              </CardTitle>
              <CardDescription>
                Actual, forecast and prior-year revenue in source {currency},{" "}
                {formatMonth(dataset.meta.periods[0], locale)} to{" "}
                {formatMonth(dataset.meta.latestPeriod, locale)}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <RevenueTrendChart
                points={scopeTrend(dataset, scope)}
                anomalies={anomalies}
                currency={currency}
                locale={locale}
                title={`${label} revenue trend`}
                description={`Line chart of monthly ${label} actual, forecast and prior-year revenue. Months with a source anomaly are marked with a vertical line naming the market.`}
              />
              <p className="text-xs text-muted-foreground">
                Line style: actual solid, forecast dashed, prior year dotted.
              </p>
            </CardContent>
            {anomalies.length > 0 && (
              <CardFooter className="flex-col items-start gap-2">
                <h4 className="text-sm font-medium">
                  Source anomalies (reported for whole markets, not calculated)
                </h4>
                <ul className="flex flex-col gap-2">
                  {anomalies.map((anomaly) => (
                    <li
                      key={`${anomaly.marketId}-${anomaly.period}-${anomaly.type}`}
                      className="flex flex-wrap items-center gap-2 text-sm"
                    >
                      <SourceAnomalyBadge />
                      <span className="font-medium">{anomaly.marketName}</span>
                      <time dateTime={anomaly.period}>
                        {formatMonth(anomaly.period, locale)}
                      </time>
                      <span className="text-muted-foreground">
                        {anomaly.type}: {anomaly.note}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardFooter>
            )}
          </Card>
        </section>

        {breakdown.length > 0 && (
          <section aria-labelledby="scope-breakdown-title">
            <Card className="h-full">
              <CardHeader>
                <CardTitle id="scope-breakdown-title">
                  <h3>{breakdownTitle(dataset, scope)}</h3>
                </CardTitle>
                <CardDescription>
                  Revenue and calculated variance vs forecast in {monthLabel};
                  select one to drill down
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-3">
                  {breakdown.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                    >
                      <div className="flex flex-col">
                        <DrillLink scope={row.scope}>{row.name}</DrillLink>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {money(row.totals.actual, true)} actual
                        </span>
                      </div>
                      <CalculatedChange
                        ratio={row.variance}
                        comparison="vs forecast"
                        locale={locale}
                      />
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </section>
        )}
      </div>

      {showMovers && (
        <section aria-labelledby="top-movers-title">
          <Card>
            <CardHeader>
              <CardTitle id="top-movers-title">
                <h3>Top movers</h3>
              </CardTitle>
              <CardDescription>
                Markets{scope.regionId === undefined ? "" : ` in ${label}`} with
                the largest calculated revenue growth vs prior year in{" "}
                {monthLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
              <MoverList
                title="Largest gains"
                emptyText="No market grew year on year."
                moves={movers.gainers}
                dataset={dataset}
                scope={scope}
                period={period}
                locale={locale}
                money={money}
              />
              <MoverList
                title="Largest declines"
                emptyText="No market declined year on year."
                moves={movers.decliners}
                dataset={dataset}
                scope={scope}
                period={period}
                locale={locale}
                money={money}
              />
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  )
}

function MetricCard({
  id,
  title,
  value,
  indicator,
  detail,
}: {
  id: string
  title: string
  value: ReactNode
  indicator?: ReactNode
  detail: string
}) {
  return (
    <section aria-labelledby={`${id}-title`}>
      <Card className="h-full">
        <CardHeader>
          <CardTitle id={`${id}-title`}>
            <h3>{title}</h3>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-heading text-3xl font-semibold tabular-nums">
              {value}
            </p>
            {indicator}
          </div>
          <p className="text-muted-foreground tabular-nums">{detail}</p>
        </CardContent>
      </Card>
    </section>
  )
}

function SourceStatusCard({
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
    const source = marketSourceSnapshot(
      dataset,
      scope.marketId,
      period,
      scope.productId
    )
    return (
      <section aria-labelledby="source-status-title">
        <Card className="h-full">
          <CardHeader>
            <CardTitle id="source-status-title">
              <h3>Source status</h3>
            </CardTitle>
            <CardDescription>Status as reported by the source</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {source.available ? (
              <>
                <SourceStatusBadge status={source.value.status} />
                <p className="text-muted-foreground">
                  Synthetic market share {source.value.sharePct}%
                </p>
              </>
            ) : (
              <UnavailableValue reason={`${source.reason}.`} />
            )}
          </CardContent>
        </Card>
      </section>
    )
  }
  return (
    <section aria-labelledby="source-status-title">
      <Card className="h-full">
        <CardHeader>
          <CardTitle id="source-status-title">
            <h3>Markets needing attention</h3>
          </CardTitle>
          <CardDescription>Status as reported by the source</CardDescription>
        </CardHeader>
        <CardContent>
          {counts.available ? (
            <dl className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <dt>
                  <SourceStatusBadge status="at_risk" />
                </dt>
                <dd className="font-heading text-3xl font-semibold tabular-nums">
                  {counts.value.atRisk}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt>
                  <SourceStatusBadge status="off_track" />
                </dt>
                <dd className="font-heading text-3xl font-semibold tabular-nums">
                  {counts.value.offTrack}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="flex flex-col gap-2">
              <UnavailableValue />
              <p className="text-muted-foreground">{counts.reason}.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

function MoverList({
  title,
  emptyText,
  moves,
  dataset,
  scope,
  period,
  locale,
  money,
}: {
  title: string
  emptyText: string
  moves: Array<MarketMove>
  dataset: Dataset
  scope: Scope
  period: Period
  locale: string
  money: (amount: number) => string
}) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-sm font-medium">{title}</h4>
      {moves.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {moves.map((move) => {
            const source = marketSourceSnapshot(
              dataset,
              move.marketId,
              period,
              scope.productId
            )
            return (
              <li
                key={move.marketId}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
              >
                <div className="flex flex-col">
                  <DrillLink
                    scope={{
                      regionId: move.regionId,
                      marketId: move.marketId,
                      productId: scope.productId,
                    }}
                  >
                    {move.marketName}
                  </DrillLink>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {money(move.actual)} vs {money(move.priorYear)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <CalculatedChange
                    ratio={move.growth}
                    comparison="YoY"
                    locale={locale}
                  />
                  {source.available ? (
                    <SourceStatusBadge status={source.value.status} />
                  ) : (
                    <UnavailableValue
                      label="Status unavailable"
                      reason={source.reason}
                    />
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
