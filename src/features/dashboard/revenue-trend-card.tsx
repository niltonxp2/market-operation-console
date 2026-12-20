import { useNavigate } from "@tanstack/react-router"
import { ChevronDownIcon } from "lucide-react"
import { Suspense, useState } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import { formatCurrency, formatMonth } from "@/market-data/format"
import {
  scopeSummary,
  scopeTrend,
  sourceAnomalies,
} from "@/market-data/metrics"
import { monthSearch } from "./dashboard-search"
import { scopeLabel } from "./drill-path"
import { RevenueTrendChart } from "./lazy-sections"
import { CalculatedChange, SourceAnomalyBadge } from "./metric-indicators"
import { MonthlyHistoryTable } from "./monthly-history-table"
import type { ReactNode } from "react"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Scope } from "@/market-data/metrics"

interface RevenueTrendCardProps {
  dataset: Dataset
  scope: Scope
  period: Period
  locale: string
  /** Whether the monthly data table starts expanded. */
  tableDefaultOpen?: boolean
  className?: string
}

/**
 * The scope's full revenue history with the selected month marked, its
 * measures, the source anomalies and a tabular equivalent of the chart.
 */
export function RevenueTrendCard({
  dataset,
  scope,
  period,
  locale,
  tableDefaultOpen = false,
  className,
}: RevenueTrendCardProps) {
  const navigate = useNavigate({ from: "/" })
  const [tableOpen, setTableOpen] = useState(tableDefaultOpen)
  const { currency, periods, latestPeriod } = dataset.meta
  const label = scopeLabel(dataset, scope)
  const anomalies = sourceAnomalies(dataset, scope)
  const summary = scopeSummary(dataset, scope, period)
  const monthLabel = formatMonth(period, locale)
  const money = (amount: number) => formatCurrency(amount, { currency, locale })
  const title = `${label} revenue trend`

  return (
    <section
      aria-labelledby="scope-trend-title"
      // A grid item would otherwise grow to fit the expanded table.
      className={cn("min-w-0", className)}
    >
      <Card className="h-full">
        <CardHeader>
          <CardTitle id="scope-trend-title">
            <h3>{title}</h3>
          </CardTitle>
          <CardDescription>
            Actual, forecast and prior-year revenue in source {currency},{" "}
            {formatMonth(periods[0], locale)} to{" "}
            {formatMonth(latestPeriod, locale)}. {monthLabel} is marked.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <section aria-labelledby="trend-selected-title">
            <h4 id="trend-selected-title" className="text-sm font-medium">
              Selected point: <time dateTime={period}>{monthLabel}</time>
            </h4>
            <dl className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-3">
              <SelectedMeasure term="Actual">
                {money(summary.totals.actual)}
              </SelectedMeasure>
              <SelectedMeasure term="Forecast">
                {money(summary.totals.forecast)}
                <CalculatedChange
                  ratio={summary.variance}
                  comparison="vs forecast"
                  locale={locale}
                  fractionDigits={2}
                />
              </SelectedMeasure>
              <SelectedMeasure term="Prior year">
                {money(summary.totals.priorYear)}
                <CalculatedChange
                  ratio={summary.growth}
                  comparison="YoY"
                  locale={locale}
                />
              </SelectedMeasure>
            </dl>
          </section>
          <Suspense
            fallback={
              <Skeleton
                role="status"
                aria-label="Loading revenue trend chart"
                // Matches the chart container's height.
                className="h-72 w-full motion-reduce:animate-none"
              />
            }
          >
            <RevenueTrendChart
              points={scopeTrend(dataset, scope)}
              anomalies={anomalies}
              selectedPeriod={period}
              onSelectPeriod={(month) =>
                void navigate({
                  search: (prev) => ({
                    ...prev,
                    month: monthSearch(dataset, month),
                  }),
                })
              }
              currency={currency}
              locale={locale}
              title={title}
              description={`Line chart of monthly ${label} actual, forecast and prior-year revenue. ${monthLabel} is marked with a solid vertical line and a ringed point on the actual line. Months with a source anomaly are marked with a dashed vertical line naming the market. Select a point to view its month; the monthly data table below lists every value.`}
            />
          </Suspense>
          <p className="text-xs text-muted-foreground">
            Line style: actual solid, forecast dashed, prior year dotted. The
            selected month has a solid vertical line and a ringed point.
          </p>
          <Collapsible open={tableOpen} onOpenChange={setTableOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="sm">
                <ChevronDownIcon
                  aria-hidden="true"
                  data-icon="inline-start"
                  className="transition-transform motion-reduce:transition-none [[data-state=open]>&]:rotate-180"
                />
                {tableOpen ? "Hide" : "Show"} monthly data table
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <section aria-labelledby="monthly-history-title" className="pt-4">
                <h4 id="monthly-history-title" className="text-sm font-medium">
                  Monthly history
                </h4>
                <MonthlyHistoryTable
                  dataset={dataset}
                  scope={scope}
                  period={period}
                  label={label}
                  locale={locale}
                  money={money}
                />
              </section>
            </CollapsibleContent>
          </Collapsible>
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
  )
}

function SelectedMeasure({
  term,
  children,
}: {
  term: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{term}</dt>
      <dd className="flex flex-wrap items-center gap-2 font-medium tabular-nums">
        {children}
      </dd>
    </div>
  )
}
