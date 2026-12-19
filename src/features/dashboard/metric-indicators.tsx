import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  BanIcon,
  CircleCheckIcon,
  CircleXIcon,
  EqualIcon,
  FlagIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { formatPercent } from "@/market-data/format"
import type { Ratio, SourceStatus } from "@/market-data/metrics"

/** A calculated change, e.g. growth or forecast variance, signalled by icon and sign as well as color. */
export function CalculatedChange({
  ratio,
  comparison,
  locale,
}: {
  ratio: Ratio
  comparison: string
  locale: string
}) {
  if (ratio === null) return <UnavailableValue />
  const direction = ratio > 0 ? "positive" : ratio < 0 ? "negative" : "zero"
  const Icon =
    direction === "positive"
      ? ArrowUpRightIcon
      : direction === "negative"
        ? ArrowDownRightIcon
        : EqualIcon
  return (
    <Badge variant={`variance-${direction}`} className="tabular-nums">
      <Icon aria-hidden="true" data-icon="inline-start" />
      {formatPercent(ratio, { locale, signed: true })} {comparison}
    </Badge>
  )
}

export function UnavailableValue({
  label = "Unavailable",
  reason,
}: {
  label?: string
  reason?: string
}) {
  return (
    <Badge variant="variance-unavailable" title={reason}>
      <BanIcon aria-hidden="true" data-icon="inline-start" />
      {label}
    </Badge>
  )
}

const statusDisplay = {
  on_track: {
    label: "On track",
    variant: "status-on-track",
    Icon: CircleCheckIcon,
  },
  at_risk: {
    label: "At risk",
    variant: "status-at-risk",
    Icon: TriangleAlertIcon,
  },
  off_track: {
    label: "Off track",
    variant: "status-off-track",
    Icon: CircleXIcon,
  },
} as const

export function sourceStatusLabel(status: SourceStatus): string {
  return statusDisplay[status].label
}

/** The status reported by the source, never derived from calculated attainment. */
export function SourceStatusBadge({ status }: { status: SourceStatus }) {
  const { label, variant, Icon } = statusDisplay[status]
  return (
    <Badge variant={variant}>
      <Icon aria-hidden="true" data-icon="inline-start" />
      {label}
    </Badge>
  )
}

export function SourceAnomalyBadge() {
  return (
    <Badge variant="source-anomaly">
      <FlagIcon aria-hidden="true" data-icon="inline-start" />
      Source anomaly
    </Badge>
  )
}
