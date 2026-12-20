import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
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
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion"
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
  /** The month marked on the full trend. */
  selectedPeriod: Period
  /** Called with the month of a clicked point. */
  onSelectPeriod: (period: Period) => void
  currency: string
  locale: string
  title: string
  description: string
}

/** Actual, forecast and prior-year revenue over time, on the shadcn Chart container. */
export function RevenueTrendChart({
  points,
  anomalies,
  selectedPeriod,
  onSelectPeriod,
  currency,
  locale,
  title,
  description,
}: RevenueTrendChartProps) {
  const animate = !usePrefersReducedMotion()
  const compact = (value: number) =>
    formatCurrency(value, { currency, locale, compact: true })
  const selectedIndex = points.findIndex(
    (point) => point.period === selectedPeriod
  )
  const selected = points.at(selectedIndex)

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-72 w-full [&_.recharts-surface]:cursor-pointer"
      role="figure"
      aria-label={title}
      aria-description={description}
    >
      <LineChart
        accessibilityLayer
        data={points}
        margin={{ top: 24, right: 8, left: 8, bottom: 0 }}
        onClick={({ activeLabel }) => {
          const period = points.find((point) => point.period === activeLabel)
          if (period) onSelectPeriod(period.period)
        }}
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
                if (!period) return null
                const month = formatMonth(period, locale)
                return period === selectedPeriod ? `${month} (selected)` : month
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
        {selected && (
          <ReferenceLine
            x={selected.period}
            stroke="var(--foreground)"
            strokeWidth={1.5}
            className="selected-month-line"
            label={(props: { viewBox?: unknown }) => (
              <SelectedMonthLabel
                viewBox={props.viewBox}
                month={formatShortMonth(selected.period, locale)}
                alignEnd={selectedIndex >= points.length / 2}
              />
            )}
          />
        )}
        <Line
          dataKey="priorYear"
          type="monotone"
          stroke="var(--color-priorYear)"
          strokeWidth={2}
          strokeDasharray="2 4"
          dot={false}
          isAnimationActive={animate}
        />
        <Line
          dataKey="actual"
          type="monotone"
          stroke="var(--color-actual)"
          strokeWidth={2.5}
          dot={false}
          isAnimationActive={animate}
        />
        <Line
          dataKey="forecast"
          type="monotone"
          stroke="var(--color-forecast)"
          strokeWidth={2}
          strokeDasharray="8 4"
          dot={false}
          isAnimationActive={animate}
        />
        {selected && (
          <ReferenceDot
            x={selected.period}
            y={selected.actual}
            r={6}
            fill="var(--background)"
            stroke="var(--color-actual)"
            strokeWidth={3}
            className="selected-month-point"
          />
        )}
        <ChartLegend content={<ChartLegendContent />} />
      </LineChart>
    </ChartContainer>
  )
}

/** Names the selected month above the plot, on the side with room for the text. */
function SelectedMonthLabel({
  viewBox,
  month,
  alignEnd,
}: {
  viewBox: unknown
  month: string
  alignEnd: boolean
}) {
  if (
    typeof viewBox !== "object" ||
    viewBox === null ||
    !("x" in viewBox) ||
    !("y" in viewBox) ||
    typeof viewBox.x !== "number" ||
    typeof viewBox.y !== "number"
  ) {
    return null
  }
  return (
    <text
      // Offsets centre the ▼ glyph over the line.
      x={viewBox.x + (alignEnd ? 5 : -5)}
      y={viewBox.y - 8}
      textAnchor={alignEnd ? "end" : "start"}
      fill="var(--foreground)"
      fontSize={11}
      fontWeight={600}
      className="selected-month-label"
    >
      {alignEnd ? `Selected: ${month} ▼` : `▼ Selected: ${month}`}
    </text>
  )
}
