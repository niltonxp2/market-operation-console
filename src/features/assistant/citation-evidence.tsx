import { useRef, useState } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowRightIcon, TableIcon, UnlinkIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ScopeSourceStatus } from "@/features/dashboard/analyst-view"
import { breakdownTitle, scopeLabel } from "@/features/dashboard/drill-path"
import { CalculatedChange } from "@/features/dashboard/metric-indicators"
import { RatioValue } from "@/features/dashboard/monthly-history-table"
import { formatCurrency, formatMonth, formatNumber } from "@/market-data/format"
import { scopeBreakdown, scopeSummary } from "@/market-data/metrics"
import { citationSearch, resolveCitation } from "./citation-target"
import type { Citation } from "./chat-contract"
import type { CitationTarget } from "./citation-target"
import type { ReactNode } from "react"
import type { Dataset } from "@/market-data/dataset"

export interface CitationEvidenceContext {
  dataset: Dataset
  locale: string
}

type ResolvedTarget = Extract<CitationTarget, { resolved: true }>

/** An answer's citations, each opening a preview of the reported source data. */
export function CitationEvidenceList({
  citations,
  label,
  dataset,
  locale,
}: CitationEvidenceContext & {
  citations: Array<Citation>
  label: (citation: Citation) => string
}) {
  return (
    <ul className="flex flex-col gap-1">
      {citations.map((citation, index) => {
        const target = resolveCitation(dataset, citation)
        return (
          <li key={index}>
            {target.resolved ? (
              <CitationEvidence
                citationLabel={label(citation)}
                target={target}
                dataset={dataset}
                locale={locale}
              />
            ) : (
              <span className="flex flex-wrap items-center gap-x-2">
                <UnlinkIcon aria-hidden className="size-3" />
                {label(citation)}
                <span className="italic">
                  (No source data: {target.reason})
                </span>
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function CitationEvidence({
  citationLabel,
  target,
  dataset,
  locale,
}: CitationEvidenceContext & {
  citationLabel: string
  target: ResolvedTarget
}) {
  const [open, setOpen] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const { scope, period } = target
  const { currency } = dataset.meta
  const money = (amount: number) => formatCurrency(amount, { currency, locale })
  const summary = scopeSummary(dataset, scope, period)
  const breakdown = scopeBreakdown(dataset, scope, period)
  const evidenceLabel = `${scopeLabel(dataset, scope)}, ${formatMonth(period, locale)}`

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="link"
          size="sm"
          aria-label={`${citationLabel}: preview source data`}
          className="h-auto p-0 text-left whitespace-normal text-interpretation-foreground underline underline-offset-4"
        >
          <TableIcon aria-hidden />
          {citationLabel}
        </Button>
      </SheetTrigger>
      <SheetContent
        className="overflow-y-auto motion-reduce:animate-none sm:max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          titleRef.current?.focus()
        }}
      >
        <SheetHeader className="pr-12">
          <Badge variant="outline">Reported source data</Badge>
          <SheetTitle
            ref={titleRef}
            tabIndex={-1}
            className="rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {evidenceLabel}
          </SheetTitle>
          <SheetDescription>
            Figures from the dataset in source {currency}; ratios are calculated
            from summed facts. The assistant cited this as “{citationLabel}”.
          </SheetDescription>
        </SheetHeader>

        <section
          aria-label="Cited figures"
          className="flex flex-col gap-2 px-4"
        >
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Figure term="Actual revenue">
              {money(summary.totals.actual)}
            </Figure>
            <Figure term="Forecast revenue">
              {money(summary.totals.forecast)}
            </Figure>
            <Figure term="Prior-year revenue">
              {money(summary.totals.priorYear)}
            </Figure>
            <Figure term="Units">
              {formatNumber(summary.totals.units, locale)}
            </Figure>
            <Figure term="Growth vs prior year">
              <CalculatedChange
                ratio={summary.growth}
                comparison="YoY"
                locale={locale}
              />
            </Figure>
            <Figure term="Forecast attainment">
              <RatioValue ratio={summary.attainment} locale={locale} />
            </Figure>
            <Figure term="Variance vs forecast">
              <CalculatedChange
                ratio={summary.variance}
                comparison="vs forecast"
                locale={locale}
                fractionDigits={2}
              />
            </Figure>
            <Figure term="Source status">
              <ScopeSourceStatus
                dataset={dataset}
                scope={scope}
                period={period}
                counts={summary.statusCounts}
              />
            </Figure>
          </dl>
        </section>

        {breakdown.length > 0 && (
          <section className="px-4">
            <Table>
              <TableCaption>
                {breakdownTitle(dataset, scope)}, {formatMonth(period, locale)},
                in source {currency}.
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Name</TableHead>
                  <TableHead scope="col" className="text-right">
                    Actual
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    Attainment
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {breakdown.map((row) => (
                  <TableRow key={row.id}>
                    <TableHead scope="row">{row.name}</TableHead>
                    <TableCell className="text-right tabular-nums">
                      {money(row.totals.actual)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <RatioValue ratio={row.attainment} locale={locale} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        )}

        <SheetFooter>
          <Button asChild>
            <Link
              to="/"
              search={(prev) => citationSearch(dataset, target, prev)}
              onClick={() => setOpen(false)}
            >
              Open {evidenceLabel} in the dashboard
              <ArrowRightIcon aria-hidden />
            </Link>
          </Button>
          <p className="text-xs text-muted-foreground">
            Selects this scope and month and clears other drill-path filters.
            Your conversation stays open.
          </p>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

function Figure({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{term}</dt>
      <dd className="font-medium tabular-nums">{children}</dd>
    </div>
  )
}
