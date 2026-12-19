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
  portfolioSummary,
  portfolioTrend,
  sourceAnomalies,
  topMovers,
} from "@/market-data/metrics"
import {
  CalculatedChange,
  SourceAnomalyBadge,
  SourceStatusBadge,
  UnavailableValue,
} from "./metric-indicators"
import { RevenueTrendChart } from "./revenue-trend-chart"
import type { ReactNode } from "react"
import type { Dataset, Period } from "@/market-data/dataset"
import type { MarketMove } from "@/market-data/metrics"

interface ExecutiveOverviewProps {
  dataset: Dataset
  period: Period
  locale: string
}

export function ExecutiveOverview({
  dataset,
  period,
  locale,
}: ExecutiveOverviewProps) {
  const { currency } = dataset.meta
  const summary = portfolioSummary(dataset, period)
  const movers = topMovers(dataset, period, 3)
  const anomalies = sourceAnomalies(dataset)
  const monthLabel = formatMonth(period, locale)
  const isLatest = period === dataset.meta.latestPeriod
  const money = (amount: number, compact = false) =>
    formatCurrency(amount, { currency, locale, compact })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-xl font-semibold">
          Executive overview
        </h2>
        <p className="text-sm text-muted-foreground">
          {isLatest ? "Latest available month" : "Selected month"}:{" "}
          <time dateTime={period} className="font-medium text-foreground">
            {monthLabel}
          </time>{" "}
          · portfolio of {dataset.markets.length} markets
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          id="portfolio-revenue"
          title="Portfolio revenue"
          value={money(summary.totals.actual, true)}
          detail={`${money(summary.totals.actual)} actual revenue across all markets and products`}
        />
        <MetricCard
          id="portfolio-growth"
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
        <StatusCountsCard counts={summary.statusCounts} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section
          aria-labelledby="portfolio-trend-title"
          className="lg:col-span-2"
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle id="portfolio-trend-title">
                <h3>Portfolio revenue trend</h3>
              </CardTitle>
              <CardDescription>
                Actual, forecast and prior-year revenue in source {currency},{" "}
                {formatMonth(dataset.meta.periods[0], locale)} to{" "}
                {formatMonth(dataset.meta.latestPeriod, locale)}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <RevenueTrendChart
                points={portfolioTrend(dataset)}
                anomalies={anomalies}
                currency={currency}
                locale={locale}
                title="Portfolio revenue trend"
                description="Line chart of monthly portfolio actual, forecast and prior-year revenue. Months with a source anomaly are marked with a vertical line naming the market."
              />
              <p className="text-xs text-muted-foreground">
                Line style: actual solid, forecast dashed, prior year dotted.
              </p>
            </CardContent>
            {anomalies.length > 0 && (
              <CardFooter className="flex-col items-start gap-2">
                <h4 className="text-sm font-medium">
                  Source anomalies (reported, not calculated)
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

        <section aria-labelledby="top-movers-title">
          <Card className="h-full">
            <CardHeader>
              <CardTitle id="top-movers-title">
                <h3>Top movers</h3>
              </CardTitle>
              <CardDescription>
                Markets with the largest calculated revenue growth vs prior year
                in {monthLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <MoverList
                title="Largest gains"
                emptyText="No market grew year on year."
                moves={movers.gainers}
                dataset={dataset}
                period={period}
                locale={locale}
                money={money}
              />
              <MoverList
                title="Largest declines"
                emptyText="No market declined year on year."
                moves={movers.decliners}
                dataset={dataset}
                period={period}
                locale={locale}
                money={money}
              />
            </CardContent>
          </Card>
        </section>
      </div>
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

function StatusCountsCard({
  counts,
}: {
  counts: ReturnType<typeof portfolioSummary>["statusCounts"]
}) {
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
  period,
  locale,
  money,
}: {
  title: string
  emptyText: string
  moves: Array<MarketMove>
  dataset: Dataset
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
            const source = marketSourceSnapshot(dataset, move.marketId, period)
            return (
              <li
                key={move.marketId}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
              >
                <div className="flex flex-col">
                  <span className="font-medium">{move.marketName}</span>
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
