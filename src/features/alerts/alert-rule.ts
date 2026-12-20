import { z } from "zod"
import { scopeSummary } from "@/market-data/metrics"
import type { Dataset, Period } from "@/market-data/dataset"
import type { Ratio } from "@/market-data/metrics"

/**
 * A personal, browser-local alert rule. Thresholds are percentages; `null`
 * means the condition is off. A market matches when an enabled KPI is
 * strictly below its threshold.
 */
export const alertRuleSchema = z
  .object({
    growthBelowPct: z.number().nullable(),
    attainmentBelowPct: z.number().nullable(),
  })
  .refine(
    (rule) => rule.growthBelowPct !== null || rule.attainmentBelowPct !== null,
    { message: "Enable at least one condition." }
  )

export type AlertRule = z.infer<typeof alertRuleSchema>

export type AlertKpi = "growth" | "attainment"

/** Where the saved rule lives. Writes may fail, e.g. when storage is full or blocked. */
export interface AlertStorage {
  load: () => Promise<AlertRule | null>
  /** Persists the rule; `null` removes it. */
  save: (rule: AlertRule | null) => Promise<void>
}

const storageKey = "market-operations-console:alert-rule:v1"

export const localAlertStorage: AlertStorage = {
  load: () =>
    Promise.resolve().then(() => {
      const raw = window.localStorage.getItem(storageKey)
      if (raw === null) return null
      try {
        const parsed = alertRuleSchema.safeParse(JSON.parse(raw))
        return parsed.success ? parsed.data : null
      } catch {
        return null
      }
    }),
  save: (rule) =>
    Promise.resolve().then(() => {
      if (rule === null) window.localStorage.removeItem(storageKey)
      else window.localStorage.setItem(storageKey, JSON.stringify(rule))
    }),
}

/** A threshold typed by the analyst, or `null` if it is not a finite number. */
export function parseThreshold(input: string): number | null {
  const trimmed = input.trim()
  if (trimmed === "") return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

const thresholdMessage = (kpi: AlertKpi) =>
  `Enter the ${kpi} threshold as a finite number.`

export const alertFormSchema = z
  .object({
    growthEnabled: z.boolean(),
    growthThreshold: z.string(),
    attainmentEnabled: z.boolean(),
    attainmentThreshold: z.string(),
  })
  .superRefine((values, ctx) => {
    if (!values.growthEnabled && !values.attainmentEnabled) {
      ctx.addIssue({
        code: "custom",
        message: "Enable at least one condition.",
        path: [],
      })
    }
    if (
      values.growthEnabled &&
      parseThreshold(values.growthThreshold) === null
    ) {
      ctx.addIssue({
        code: "custom",
        message: thresholdMessage("growth"),
        path: ["growthThreshold"],
      })
    }
    if (
      values.attainmentEnabled &&
      parseThreshold(values.attainmentThreshold) === null
    ) {
      ctx.addIssue({
        code: "custom",
        message: thresholdMessage("attainment"),
        path: ["attainmentThreshold"],
      })
    }
  })

export type AlertFormValues = z.infer<typeof alertFormSchema>

export function formValues(rule: AlertRule | null): AlertFormValues {
  return {
    growthEnabled: rule?.growthBelowPct != null,
    growthThreshold: rule?.growthBelowPct?.toString() ?? "",
    attainmentEnabled: rule?.attainmentBelowPct != null,
    attainmentThreshold: rule?.attainmentBelowPct?.toString() ?? "",
  }
}

/** The rule described by valid form values. */
export function ruleFromForm(values: AlertFormValues): AlertRule {
  return alertRuleSchema.parse({
    growthBelowPct: values.growthEnabled
      ? parseThreshold(values.growthThreshold)
      : null,
    attainmentBelowPct: values.attainmentEnabled
      ? parseThreshold(values.attainmentThreshold)
      : null,
  })
}

export interface AlertMatch {
  regionId: string
  marketId: string
  marketName: string
  growth: Ratio
  attainment: Ratio
  /** The enabled conditions this market meets. */
  matched: Array<AlertKpi>
}

const isBelow = (ratio: Ratio, thresholdPct: number | null) =>
  // Scale the threshold, not the ratio: 0.29 * 100 is 28.999999999999996.
  ratio !== null && thresholdPct !== null && ratio < thresholdPct / 100

/** Whole markets whose selected-month KPIs fall strictly below an enabled threshold. Unavailable KPIs never match. */
export function alertMatches(
  dataset: Dataset,
  period: Period,
  rule: AlertRule
): Array<AlertMatch> {
  return dataset.markets.flatMap((market) => {
    const { growth, attainment } = scopeSummary(
      dataset,
      { regionId: market.regionId, marketId: market.id },
      period
    )
    const matched: Array<AlertKpi> = []
    if (isBelow(growth, rule.growthBelowPct)) matched.push("growth")
    if (isBelow(attainment, rule.attainmentBelowPct)) matched.push("attainment")
    if (matched.length === 0) return []
    return [
      {
        regionId: market.regionId,
        marketId: market.id,
        marketName: market.name,
        growth,
        attainment,
        matched,
      },
    ]
  })
}
