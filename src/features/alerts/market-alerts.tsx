import { useForm, useStore } from "@tanstack/react-form"
import { BellRingIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DrillLink } from "@/features/dashboard/drill-path"
import { RatioValue } from "@/features/dashboard/monthly-history-table"
import { CalculatedChange } from "@/features/dashboard/metric-indicators"
import { formatMonth } from "@/market-data/format"
import {
  alertFormSchema,
  alertMatches,
  formValues,
  localAlertStorage,
  ruleFromForm,
} from "./alert-rule"
import { useAlertRule } from "./use-alert-rule"
import type { AlertRuleProblem } from "./use-alert-rule"
import type {
  AlertFormValues,
  AlertKpi,
  AlertRule,
  AlertStorage,
} from "./alert-rule"
import type { Dataset, Period } from "@/market-data/dataset"

interface MarketAlertsProps {
  dataset: Dataset
  period: Period
  locale: string
  storage?: AlertStorage
  /** "summary" lists matched market names only, for the executive view. */
  matchDetail?: "table" | "summary"
}

const alertKpis = ["growth", "attainment"] as const satisfies Array<AlertKpi>

const kpiFields = {
  growth: {
    label: "Growth vs prior year",
    ruleKey: "growthBelowPct",
    enabledName: "growthEnabled",
    thresholdName: "growthThreshold",
    thresholdLabel: "Growth threshold (%)",
    description:
      "Year-on-year growth of the whole market, e.g. 0 for any decline. Markets without prior-year revenue are skipped.",
  },
  attainment: {
    label: "Forecast attainment",
    ruleKey: "attainmentBelowPct",
    enabledName: "attainmentEnabled",
    thresholdName: "attainmentThreshold",
    thresholdLabel: "Attainment threshold (%)",
    description:
      "Actual as a share of forecast, e.g. 95. Markets without a forecast are skipped.",
  },
} as const satisfies Record<
  AlertKpi,
  {
    label: string
    ruleKey: keyof AlertRule
    enabledName: keyof AlertFormValues
    thresholdName: keyof AlertFormValues
    thresholdLabel: string
    description: string
  }
>

function formatThreshold(pct: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 4,
  }).format(pct / 100)
}

function conditionText(kpi: AlertKpi, rule: AlertRule, locale: string) {
  const pct = rule[kpiFields[kpi].ruleKey]
  return pct === null
    ? undefined
    : `${kpiFields[kpi].label.toLowerCase()} is below ${formatThreshold(pct, locale)}`
}

/** e.g. "growth vs prior year is below 0% or forecast attainment is below 95%" */
function describeRule(rule: AlertRule, locale: string) {
  return alertKpis
    .map((kpi) => conditionText(kpi, rule, locale))
    .filter((text) => text !== undefined)
    .join(" or ")
}

/** A personal criterion match: distinct from, and never a replacement for, source status. */
function AlertMatchBadge() {
  return (
    <Badge variant="alert-match">
      <BellRingIcon aria-hidden="true" data-icon="inline-start" />
      Alert match
    </Badge>
  )
}

/** Browser-local alert thresholds and the markets that meet them in the selected month. */
export function MarketAlerts({
  dataset,
  period,
  locale,
  storage = localAlertStorage,
  matchDetail = "table",
}: MarketAlertsProps) {
  const { state, save } = useAlertRule(storage)

  return (
    <section aria-labelledby="market-alerts-title">
      <Card>
        <CardHeader>
          <CardTitle id="market-alerts-title">
            <h3>My market alerts</h3>
          </CardTitle>
          <CardDescription>
            Personal criteria saved in this browser only. Alert matches are your
            own flags and never change the status reported by the source.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {state.status === "loading" ? (
            <p className="text-sm text-muted-foreground">
              Loading your saved alert rule…
            </p>
          ) : (
            <>
              <SavedRuleSummary
                rule={state.rule}
                saving={state.saving}
                locale={locale}
              />
              {state.problem !== undefined && (
                <RuleProblem problem={state.problem} />
              )}
              {state.rule !== null && matchDetail === "summary" && (
                <AlertMatchesSummary
                  dataset={dataset}
                  period={period}
                  locale={locale}
                  rule={state.rule}
                />
              )}
              {state.rule !== null && matchDetail === "table" && (
                <AlertMatchesTable
                  dataset={dataset}
                  period={period}
                  locale={locale}
                  rule={state.rule}
                />
              )}
              <AlertRuleForm
                key={state.revision}
                initialRule={state.rule}
                canClear={state.rule !== null}
                onSave={save}
              />
            </>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

function RuleProblem({ problem }: { problem: AlertRuleProblem }) {
  const [title, consequence] =
    problem.kind === "load"
      ? [
          "Couldn’t read your saved alert rule",
          "Alerts are off until you save a rule.",
        ]
      : [
          "Couldn’t save your alert rule",
          problem.restored
            ? "Your previous saved rule has been restored."
            : "Your newer rule is still being saved.",
        ]
  return (
    <Alert variant="destructive">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {consequence} {problem.message}
      </AlertDescription>
    </Alert>
  )
}

function SavedRuleSummary({
  rule,
  saving,
  locale,
}: {
  rule: AlertRule | null
  saving: boolean
  locale: string
}) {
  return (
    <p className="text-sm" role="status">
      {rule === null ? (
        "No alert rule saved."
      ) : (
        <>Alerting on markets where {describeRule(rule, locale)}.</>
      )}
      {saving && <span className="text-muted-foreground"> Saving…</span>}
    </p>
  )
}

function AlertMatchesSummary({
  dataset,
  period,
  locale,
  rule,
}: {
  dataset: Dataset
  period: Period
  locale: string
  rule: AlertRule
}) {
  const matches = alertMatches(dataset, period, rule)
  const month = formatMonth(period, locale)
  if (matches.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No markets match your alert rule in {month}.
      </p>
    )
  }
  return (
    <section
      aria-labelledby="alert-matches-title"
      className="flex flex-col gap-2"
    >
      <h4
        id="alert-matches-title"
        className="inline-flex flex-wrap items-center gap-2 text-sm font-medium"
      >
        <AlertMatchBadge />
        {matches.length}{" "}
        {matches.length === 1 ? "market matches" : "markets match"} in {month}
      </h4>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {matches.map((match) => (
          <li key={match.marketId}>
            <DrillLink
              scope={{ regionId: match.regionId, marketId: match.marketId }}
            >
              {match.marketName}
            </DrillLink>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        The analyst view lists each market&rsquo;s growth and attainment.
      </p>
    </section>
  )
}

function AlertMatchesTable({
  dataset,
  period,
  locale,
  rule,
}: {
  dataset: Dataset
  period: Period
  locale: string
  rule: AlertRule
}) {
  const matches = alertMatches(dataset, period, rule)
  const month = formatMonth(period, locale)
  if (matches.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No markets match your alert rule in {month}.
      </p>
    )
  }
  return (
    <Table>
      <TableCaption>
        Alert matches, {month}: {matches.length}{" "}
        {matches.length === 1 ? "market" : "markets"} with whole-market growth
        or attainment strictly below your enabled thresholds. Markets with an
        unavailable measure are not matched on it.
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Market</TableHead>
          <TableHead scope="col">{kpiFields.growth.label}</TableHead>
          <TableHead scope="col" className="text-right">
            {kpiFields.attainment.label}
          </TableHead>
          <TableHead scope="col">Your alert</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {matches.map((match) => (
          <TableRow key={match.marketId}>
            <TableHead scope="row">
              <DrillLink
                scope={{ regionId: match.regionId, marketId: match.marketId }}
              >
                {match.marketName}
              </DrillLink>
            </TableHead>
            <TableCell>
              <CalculatedChange
                ratio={match.growth}
                comparison="YoY"
                locale={locale}
              />
            </TableCell>
            <TableCell className="text-right tabular-nums">
              <RatioValue ratio={match.attainment} locale={locale} />
            </TableCell>
            <TableCell>
              <span className="inline-flex flex-wrap items-center gap-2">
                <AlertMatchBadge />
                <span className="text-xs">
                  {match.matched
                    .map((kpi) => conditionText(kpi, rule, locale))
                    .join("; ")}
                </span>
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** Form-level issues without a field path, e.g. "Enable at least one condition." */
function rootErrors(errors: ReadonlyArray<unknown>) {
  return errors.flatMap((error) => {
    if (typeof error !== "object" || error === null || !("" in error)) {
      return []
    }
    const issues: unknown = error[""]
    return Array.isArray(issues) ? (issues as Array<{ message?: string }>) : []
  })
}

function AlertRuleForm({
  initialRule,
  canClear,
  onSave,
}: {
  initialRule: AlertRule | null
  canClear: boolean
  onSave: (rule: AlertRule | null) => void
}) {
  const form = useForm({
    defaultValues: formValues(initialRule),
    validators: { onChange: alertFormSchema, onSubmit: alertFormSchema },
    onSubmit: ({ value }) => onSave(ruleFromForm(value)),
  })
  const submitted = useStore(
    form.store,
    (formState) => formState.submissionAttempts > 0
  )
  const formErrors = useStore(form.store, (formState) => formState.errors)

  const thresholdField = (kpi: AlertKpi) => {
    const { label, enabledName, thresholdName, thresholdLabel, description } =
      kpiFields[kpi]
    const descriptionId = `alert-${kpi}-description`
    return (
      <form.Subscribe
        key={kpi}
        selector={(formState) => formState.values[enabledName]}
      >
        {(enabled) => (
          <FieldGroup className="gap-3">
            <form.Field name={enabledName}>
              {(field) => (
                <Field orientation="horizontal">
                  <Checkbox
                    id={`alert-${kpi}-enabled`}
                    checked={field.state.value}
                    onCheckedChange={(checked) =>
                      field.handleChange(checked === true)
                    }
                    onBlur={field.handleBlur}
                    aria-describedby={descriptionId}
                  />
                  <FieldContent>
                    <FieldLabel htmlFor={`alert-${kpi}-enabled`}>
                      Alert when {label.toLowerCase()} is below a threshold
                    </FieldLabel>
                    <FieldDescription id={descriptionId}>
                      {description}
                    </FieldDescription>
                  </FieldContent>
                </Field>
              )}
            </form.Field>
            <form.Field name={thresholdName}>
              {(field) => {
                const showErrors =
                  enabled && (field.state.meta.isTouched || submitted)
                const invalid = showErrors && !field.state.meta.isValid
                const errorId = `alert-${kpi}-threshold-error`
                return (
                  <Field data-invalid={invalid} data-disabled={!enabled}>
                    <FieldLabel htmlFor={`alert-${kpi}-threshold`}>
                      {thresholdLabel}
                    </FieldLabel>
                    <Input
                      id={`alert-${kpi}-threshold`}
                      inputMode="decimal"
                      autoComplete="off"
                      className="max-w-40"
                      disabled={!enabled}
                      value={field.state.value}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                      onBlur={field.handleBlur}
                      aria-invalid={invalid}
                      aria-describedby={
                        invalid ? `${descriptionId} ${errorId}` : descriptionId
                      }
                    />
                    {invalid && (
                      <FieldError
                        id={errorId}
                        errors={field.state.meta.errors}
                      />
                    )}
                  </Field>
                )
              }}
            </form.Field>
          </FieldGroup>
        )}
      </form.Subscribe>
    )
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <FieldSet>
        <FieldLegend>Alert conditions</FieldLegend>
        <FieldDescription>
          A market matches when any enabled condition is met for the selected
          month: its value is strictly below the threshold.
        </FieldDescription>
        {submitted && <FieldError errors={rootErrors(formErrors)} />}
        {alertKpis.map(thresholdField)}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save alert rule</Button>
          {canClear && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                form.reset(formValues(null))
                onSave(null)
              }}
            >
              Remove alert rule
            </Button>
          )}
        </div>
      </FieldSet>
    </form>
  )
}
