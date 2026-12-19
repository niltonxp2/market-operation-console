import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import {
  formatCurrency,
  formatMonth,
  formatShortMonth,
} from "@/market-data/format"
import type { ChartConfig } from "@/components/ui/chart"
import type { Period } from "@/market-data/dataset"
import type { CitedAnomaly, TrendPoint } from "@/market-data/metrics"

const chartConfig = {
  actual: { label: "Actual", color: "var(--chart-1)" },
  forecast: { label: "Forecast", color: "var(--chart-2)" },
  priorYear: { label: "Prior year", color: "var(--chart-3)" },
} satisfies ChartConfig

interface RevenueTrendChartProps {
  points: Array<TrendPoint>
  /** Source anomalies to mark, labelled with the market that reported them. */
  anomalies: ReadonlyArray<CitedAnomaly>
  currency: string
  locale: string
  title: string
  description: string
}

/** Actual, forecast and prior-year revenue over time, on the shadcn Chart container. */
export function RevenueTrendChart({
  points,
  anomalies,
  currency,
  locale,
  title,
  description,
}: RevenueTrendChartProps) {
  const compact = (value: number) =>
    formatCurrency(value, { currency, locale, compact: true })

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-72 w-full"
      role="figure"
      aria-label={title}
      aria-description={description}
    >
      <LineChart
        accessibilityLayer
        data={points}
        margin={{ top: 16, right: 8, left: 8, bottom: 0 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="period"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
          tickFormatter={(period: Period) => formatShortMonth(period, locale)}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={72}
          domain={["auto", "auto"]}
          tickFormatter={compact}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => {
                const period = payload[0]?.payload?.period as Period | undefined
                return period ? formatMonth(period, locale) : null
              }}
              formatter={(value, name) => (
                <div className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">
                    {chartConfig[name as keyof typeof chartConfig].label}
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatCurrency(Number(value), { currency, locale })}
                  </span>
                </div>
              )}
            />
          }
        />
        {anomalies.map((anomaly) => (
          <ReferenceLine
            key={`${anomaly.marketId}-${anomaly.period}`}
            x={anomaly.period}
            stroke="var(--source-anomaly-foreground)"
            strokeDasharray="2 2"
            label={{
              value: `⚑ ${anomaly.marketName} source anomaly`,
              position: "insideTopRight",
              fill: "var(--source-anomaly-foreground)",
              fontSize: 11,
            }}
          />
        ))}
        <Line
          dataKey="priorYear"
          type="monotone"
          stroke="var(--color-priorYear)"
          strokeWidth={2}
          strokeDasharray="2 4"
          dot={false}
        />
        <Line
          dataKey="actual"
          type="monotone"
          stroke="var(--color-actual)"
          strokeWidth={2.5}
          dot={false}
        />
        <Line
          dataKey="forecast"
          type="monotone"
          stroke="var(--color-forecast)"
          strokeWidth={2}
          strokeDasharray="8 4"
          dot={false}
        />
        <ChartLegend content={<ChartLegendContent />} />
      </LineChart>
    </ChartContainer>
  )
}
