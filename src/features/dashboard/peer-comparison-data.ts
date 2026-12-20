import { marketSourceSnapshot, scopeSummary } from "@/market-data/metrics"
import type { PeerKind, PeerSet } from "./dashboard-search"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Scope, SourceFact } from "@/market-data/metrics"

export type PeerMetricKey =
  "revenue" | "units" | "growth" | "attainment" | "share"

export interface Peer {
  id: string
  name: string
  /** The drill-path scope that opens this peer, keeping the product filter. */
  scope: Scope
}

export interface PeerMetric {
  key: PeerMetricKey
  label: string
  /** One value per peer, in peer order. */
  values: Array<SourceFact<number>>
  /**
   * The radar axis: the centre is `domain[0]` and the outer ring `domain[1]`.
   * `null` when the metric is not plotted because a peer's value is unavailable.
   */
  domain: readonly [number, number] | null
  /** Why the metric is not plotted; set exactly when `domain` is `null`. */
  unplottedReason?: string
}

export interface PeerComparison {
  kind: PeerKind
  peers: Array<Peer>
  metrics: Array<PeerMetric>
}

/** Each axis includes its reference point: zero, or 100% for attainment. */
const metricDefinitions: ReadonlyArray<{
  key: PeerMetricKey
  label: string
  anchor: number
}> = [
  { key: "revenue", label: "Actual revenue", anchor: 0 },
  { key: "units", label: "Units", anchor: 0 },
  { key: "growth", label: "Growth vs prior year", anchor: 0 },
  { key: "attainment", label: "Forecast attainment", anchor: 1 },
  { key: "share", label: "Market share (source)", anchor: 0 },
]

function niceStep(span: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(span))
  const multiple = [1, 2, 2.5, 5, 10].find((m) => m * magnitude >= span) ?? 10
  return multiple * magnitude
}

/** Strips floating-point noise such as 0.30000000000000004. */
function tidy(value: number): number {
  return Number(value.toPrecision(12))
}

/** A readable axis range covering every value and the anchor, in about four steps. */
export function niceDomain(
  values: ReadonlyArray<number>,
  anchor: number
): readonly [number, number] {
  const low = Math.min(anchor, ...values)
  let high = Math.max(anchor, ...values)
  // Equal values still need an axis with width.
  if (high === low) high = low + (Math.abs(low) || 1)
  const step = niceStep((high - low) / 4)
  return [
    tidy(Math.floor(low / step) * step),
    tidy(Math.ceil(high / step) * step),
  ]
}

/** Position on an axis from 0 (centre) to 100 (outer ring). */
export function axisPosition(
  value: number,
  [low, high]: readonly [number, number]
): number {
  return ((value - low) / (high - low)) * 100
}

function ratioFact(value: number | null, reason: string): SourceFact<number> {
  return value === null
    ? { available: false, reason }
    : { available: true, value }
}

function peerScope(
  dataset: Dataset,
  kind: PeerKind,
  id: string,
  productId: string | undefined
): Scope {
  const product = productId === undefined ? {} : { productId }
  if (kind === "region") return { regionId: id, ...product }
  const market = dataset.markets.find((candidate) => candidate.id === id)
  return { regionId: market?.regionId, marketId: id, ...product }
}

function peerShare(
  dataset: Dataset,
  kind: PeerKind,
  id: string,
  period: Period,
  productId: string | undefined
): SourceFact<number> {
  if (kind === "region") {
    return {
      available: false,
      reason: "Source share is reported for markets, not regions",
    }
  }
  const snapshot = marketSourceSnapshot(dataset, id, period, productId)
  if (!snapshot.available) return snapshot
  return { available: true, value: tidy(snapshot.value.sharePct / 100) }
}

/**
 * Compares peers on the same month and product filter. Revenue, units and
 * ratios are calculated from summed facts; share is the source's latest-month
 * figure for whole markets. A metric that is unavailable for any peer is
 * listed but not plotted, so a missing value never reads as zero.
 */
export function peerComparison(
  dataset: Dataset,
  peers: PeerSet,
  period: Period,
  productId: string | undefined
): PeerComparison {
  const entities = peers.kind === "market" ? dataset.markets : dataset.regions
  const columns = peers.ids.map((id) => ({
    id,
    name: entities.find((entity) => entity.id === id)?.name ?? id,
    scope: peerScope(dataset, peers.kind, id, productId),
  }))
  const values = columns.map(({ id, scope }) => {
    const summary = scopeSummary(dataset, scope, period)
    return {
      revenue: { available: true, value: summary.totals.actual },
      units: { available: true, value: summary.totals.units },
      growth: ratioFact(summary.growth, "Prior-year revenue is zero"),
      attainment: ratioFact(summary.attainment, "Forecast revenue is zero"),
      share: peerShare(dataset, peers.kind, id, period, productId),
    } satisfies Record<PeerMetricKey, SourceFact<number>>
  })

  return {
    kind: peers.kind,
    peers: columns,
    metrics: metricDefinitions.map(({ key, label, anchor }) => {
      const metricValues = values.map((peer) => peer[key])
      const available = metricValues.flatMap((fact) =>
        fact.available ? [fact.value] : []
      )
      if (available.length === metricValues.length) {
        return {
          key,
          label,
          values: metricValues,
          domain: niceDomain(available, anchor),
        }
      }
      const reasons = new Set(
        metricValues.flatMap((fact) => (fact.available ? [] : [fact.reason]))
      )
      return {
        key,
        label,
        values: metricValues,
        domain: null,
        unplottedReason: [...reasons].join("; "),
      }
    }),
  }
}
