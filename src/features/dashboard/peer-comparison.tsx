import { useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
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
import {
  formatCurrency,
  formatMonth,
  formatNumber,
  formatPercent,
} from "@/market-data/format"
import { MAX_PEERS, parsePeers, peersSearch } from "./dashboard-search"
import { DrillLink, scopeNames } from "./drill-path"
import { UnavailableValue } from "./metric-indicators"
import { axisPosition, peerComparison } from "./peer-comparison-data"
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion"
import type { ChartConfig } from "@/components/ui/chart"
import type { PeerKind, PeerSet } from "./dashboard-search"
import type {
  PeerComparison as Comparison,
  PeerMetric,
  PeerMetricKey,
} from "./peer-comparison-data"
import type { Dataset, Period } from "@/market-data/dataset"

/** Line styles that tell peers apart without color, one per chart color. */
const peerStyles = [
  { color: "var(--chart-1)", dash: undefined, name: "solid line" },
  { color: "var(--chart-2)", dash: "8 4", name: "dashed line" },
  { color: "var(--chart-3)", dash: "2 4", name: "dotted line" },
  { color: "var(--chart-4)", dash: "10 4 2 4", name: "dash-dot line" },
  { color: "var(--chart-5)", dash: "16 6", name: "long-dashed line" },
] as const

const kindLabels: Record<PeerKind, { plural: string; singular: string }> = {
  market: { plural: "Markets", singular: "market" },
  region: { plural: "Regions", singular: "region" },
}

interface Formatters {
  value: (key: PeerMetricKey, value: number) => string
  scale: (key: PeerMetricKey, value: number) => string
}

function formatters(currency: string, locale: string): Formatters {
  const format = (key: PeerMetricKey, value: number, compact: boolean) => {
    switch (key) {
      case "revenue":
        return formatCurrency(value, { currency, locale, compact })
      case "units":
        return formatNumber(value, locale, { compact })
      case "growth":
        return formatPercent(value, { locale, signed: true })
      case "attainment":
      case "share":
        return formatPercent(value, { locale })
    }
  }
  return {
    value: (key, value) => format(key, value, false),
    scale: (key, value) => format(key, value, true),
  }
}

function scaleText(metric: PeerMetric, format: Formatters): string | null {
  if (metric.domain === null) return null
  const [low, high] = metric.domain
  return `${format.scale(metric.key, low)} – ${format.scale(metric.key, high)}`
}

interface PeerComparisonProps {
  dataset: Dataset
  peers: PeerSet | undefined
  period: Period
  productId: string | undefined
  locale: string
}

/** Peer markets or regions compared on a radar with labeled scales and an exact-values table. */
export function PeerComparison({
  dataset,
  peers,
  period,
  productId,
  locale,
}: PeerComparisonProps) {
  const navigate = useNavigate({ from: "/" })
  const [chosenKind, setChosenKind] = useState<PeerKind>("market")
  const kind = peers?.kind ?? chosenKind
  const entities = kind === "market" ? dataset.markets : dataset.regions
  const selected = peers?.ids ?? []
  const comparison = peers
    ? peerComparison(dataset, peers, period, productId)
    : undefined
  const product = scopeNames(dataset, { productId }).product
  const format = formatters(dataset.meta.currency, locale)
  const context = `${formatMonth(period, locale)}${product ? `, ${product} only` : ""}`

  const commit = (ids: Array<string>) =>
    void navigate({
      search: (prev) => ({
        ...prev,
        peers: peersSearch(parsePeers(dataset, ids.join(","))),
      }),
    })

  return (
    <section aria-labelledby="peer-comparison-title">
      <Card>
        <CardHeader>
          <CardTitle id="peer-comparison-title">
            <h3>Peer comparison</h3>
          </CardTitle>
          <CardDescription>
            Compare up to {MAX_PEERS} markets or regions for {context}. Every
            peer uses the same month and product filter.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span id="peer-kind-label" className="text-xs font-medium">
                Compare
              </span>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                spacing={0}
                aria-labelledby="peer-kind-label"
                value={kind}
                onValueChange={(value) => {
                  if (value !== "market" && value !== "region") return
                  setChosenKind(value)
                  if (peers && peers.kind !== value) commit([])
                }}
              >
                <ToggleGroupItem value="market">Markets</ToggleGroupItem>
                <ToggleGroupItem value="region">Regions</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <ToggleGroup
              type="multiple"
              variant="outline"
              size="sm"
              className="flex-wrap"
              aria-label={`Peer ${kindLabels[kind].plural.toLowerCase()}`}
              value={selected}
              onValueChange={commit}
            >
              {entities.map((entity) => {
                const index = selected.indexOf(entity.id)
                return (
                  <ToggleGroupItem
                    key={entity.id}
                    value={entity.id}
                    disabled={index === -1 && selected.length >= MAX_PEERS}
                  >
                    {index !== -1 && <LineSample index={index} />}
                    {entity.name}
                  </ToggleGroupItem>
                )
              })}
            </ToggleGroup>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {selected.length} of {MAX_PEERS}{" "}
              {kindLabels[kind].plural.toLowerCase()} selected.
              {selected.length < 2 &&
                ` Choose ${selected.length === 0 ? "two or more" : "at least one more"} to compare profiles.`}
            </p>
          </div>

          {comparison && (
            <>
              <PeerRadar
                comparison={comparison}
                format={format}
                context={context}
              />
              <ExactValuesTable
                comparison={comparison}
                format={format}
                context={context}
              />
            </>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

function LineSample({ index }: { index: number }) {
  const style = peerStyles[index]
  return (
    <svg
      width="24"
      height="8"
      viewBox="0 0 24 8"
      aria-hidden="true"
      className="shrink-0"
    >
      <line
        x1="0"
        y1="4"
        x2="24"
        y2="4"
        stroke={style.color}
        strokeWidth="2.5"
        strokeDasharray={style.dash}
      />
    </svg>
  )
}

function PeerRadar({
  comparison,
  format,
  context,
}: {
  comparison: Comparison
  format: Formatters
  context: string
}) {
  const animate = !usePrefersReducedMotion()
  const plotted = comparison.metrics.filter((metric) => metric.domain !== null)
  const unplotted = comparison.metrics.filter(
    (metric) => metric.domain === null
  )
  const chartConfig: ChartConfig = Object.fromEntries(
    comparison.peers.map((peer, index) => [
      peer.id,
      { label: peer.name, color: peerStyles[index].color },
    ])
  )
  const data = plotted.map((metric) => ({
    key: metric.key,
    ...Object.fromEntries(
      comparison.peers.map((peer, index) => {
        const fact = metric.values[index]
        return [
          peer.id,
          fact.available && metric.domain
            ? axisPosition(fact.value, metric.domain)
            : null,
        ]
      })
    ),
  }))
  const metricByKey = new Map(
    comparison.metrics.map((metric) => [metric.key, metric])
  )
  const names = comparison.peers.map((peer) => peer.name).join(", ")
  const title = `Peer comparison radar: ${names}, ${context}`
  const description =
    plotted.length >= 3
      ? `Each axis has its own scale from the centre to the outer ring: ${plotted
          .map((metric) => `${metric.label} ${scaleText(metric, format)}`)
          .join("; ")}. Exact values are in the table below.`
      : "Too few measures are available to draw a radar. Exact values are in the table below."

  return (
    <div className="flex flex-col gap-3">
      {plotted.length >= 3 ? (
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-auto h-96 w-full max-w-2xl"
          role="figure"
          aria-label={title}
          aria-description={description}
        >
          <RadarChart accessibilityLayer data={data} outerRadius="68%">
            <PolarGrid />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <PolarAngleAxis
              dataKey="key"
              tick={(props: AxisTickProps) => {
                const metric = metricByKey.get(props.payload?.value as never)
                if (!metric) return <g />
                return (
                  <AxisTick
                    {...props}
                    label={metric.label}
                    scale={scaleText(metric, format) ?? ""}
                  />
                )
              }}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const key = payload[0]?.payload?.key as
                      PeerMetricKey | undefined
                    return key ? metricByKey.get(key)?.label : null
                  }}
                  formatter={(_, name, item) => {
                    const peerIndex = comparison.peers.findIndex(
                      (peer) => peer.id === name
                    )
                    const metric = metricByKey.get(
                      item.payload?.key as PeerMetricKey
                    )
                    const fact = metric?.values[peerIndex]
                    if (!metric || !fact) return null
                    return (
                      <div className="flex w-full justify-between gap-4">
                        <span className="text-muted-foreground">
                          {comparison.peers[peerIndex].name}
                        </span>
                        <span className="font-medium tabular-nums">
                          {fact.available
                            ? format.value(metric.key, fact.value)
                            : "Unavailable"}
                        </span>
                      </div>
                    )
                  }}
                />
              }
            />
            {comparison.peers.map((peer, index) => (
              <Radar
                key={peer.id}
                dataKey={peer.id}
                name={peer.id}
                stroke={`var(--color-${peer.id})`}
                strokeWidth={2.5}
                strokeDasharray={peerStyles[index].dash}
                fill={`var(--color-${peer.id})`}
                fillOpacity={0.06}
                dot={{ r: 3, fillOpacity: 1 }}
                isAnimationActive={animate}
              />
            ))}
          </RadarChart>
        </ChartContainer>
      ) : (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}
      <ul
        aria-label="Legend: peers"
        className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm"
      >
        {comparison.peers.map((peer, index) => (
          <li key={peer.id} className="flex items-center gap-2">
            <LineSample index={index} />
            {peer.name}
            <span className="sr-only">({peerStyles[index].name})</span>
          </li>
        ))}
      </ul>
      <p className="text-center text-xs text-muted-foreground">
        Each axis has its own labeled scale, from the centre to the outer ring,
        so distances are not comparable across axes.
        {unplotted.length > 0 &&
          ` Not plotted because unavailable: ${unplotted.map((metric) => metric.label).join(", ")}.`}
      </p>
    </div>
  )
}

interface AxisTickProps {
  x?: number | string
  y?: number | string
  cy?: number | string
  radius?: number | string
  textAnchor?: string
  payload?: { value?: unknown }
}

/** Names an axis and its scale, from the centre to the outer ring. */
function AxisTick({
  x,
  y,
  cy,
  radius,
  textAnchor,
  label,
  scale,
}: AxisTickProps & { label: string; scale: string }) {
  const anchor =
    textAnchor === "start" || textAnchor === "end" ? textAnchor : "middle"
  // Two-line labels grow away from the centre so they never cover outer-ring points.
  const rise = (Number(cy) - Number(y)) / Number(radius)
  const firstLineOffset =
    rise > 0.5 ? "-1.6em" : rise < -0.5 ? "0.9em" : "-0.2em"
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fill="var(--foreground)"
      fontSize={12}
      className="peer-axis-label"
    >
      <tspan x={x} dy={firstLineOffset} fontWeight={600}>
        {label}
      </tspan>
      <tspan x={x} dy="1.2em" fill="var(--muted-foreground)" fontSize={11}>
        {scale}
      </tspan>
    </text>
  )
}

function ExactValuesTable({
  comparison,
  format,
  context,
}: {
  comparison: Comparison
  format: Formatters
  context: string
}) {
  return (
    <Table>
      <TableCaption>
        Exact values compared on the radar, {context}. The axis scale runs from
        the centre to the outer ring.
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Measure</TableHead>
          {comparison.peers.map((peer, index) => (
            <TableHead key={peer.id} scope="col" className="text-right">
              <span className="inline-flex items-center gap-2">
                <LineSample index={index} />
                <DrillLink scope={peer.scope}>{peer.name}</DrillLink>
              </span>
            </TableHead>
          ))}
          <TableHead scope="col">Axis scale</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {comparison.metrics.map((metric) => (
          <TableRow key={metric.key}>
            <TableHead scope="row">{metric.label}</TableHead>
            {metric.values.map((fact, index) => (
              <TableCell
                key={comparison.peers[index].id}
                className="text-right tabular-nums"
              >
                {fact.available ? (
                  format.value(metric.key, fact.value)
                ) : (
                  <UnavailableValue />
                )}
              </TableCell>
            ))}
            <TableCell className="text-muted-foreground">
              {scaleText(metric, format) ??
                `Not plotted: ${metric.unplottedReason}`}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
