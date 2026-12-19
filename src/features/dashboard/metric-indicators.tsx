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

const directionDisplay = {
  positive: { variant: "variance-positive", Icon: ArrowUpRightIcon },
  negative: { variant: "variance-negative", Icon: ArrowDownRightIcon },
  zero: { variant: "variance-zero", Icon: EqualIcon },
} as const

/** A calculated change, e.g. growth or forecast variance, signalled by icon and sign as well as color. */
export function CalculatedChange({
  ratio,
  comparison,
  locale,
  fractionDigits,
}: {
  ratio: Ratio
  comparison: string
  locale: string
  fractionDigits?: number
}) {
  if (ratio === null) return <UnavailableValue />
  const { variant, Icon } =
    directionDisplay[ratio > 0 ? "positive" : ratio < 0 ? "negative" : "zero"]
  return (
    <Badge variant={variant} className="tabular-nums">
      <Icon aria-hidden="true" data-icon="inline-start" />
      {formatPercent(ratio, { locale, signed: true, fractionDigits })}{" "}
      {comparison}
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
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge variant="variance-unavailable">
        <BanIcon aria-hidden="true" data-icon="inline-start" />
        {label}
      </Badge>
      {reason && (
        <span className="text-xs font-normal text-muted-foreground">
          {reason}
        </span>
      )}
    </span>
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
