import { z } from "zod"

const periodSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected a YYYY-MM period")
const idSchema = z.string().min(1)
const amountSchema = z.number().finite().nonnegative()

const datasetSchema = z.object({
  meta: z.object({
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/, "Expected an ISO 4217 currency code"),
    periods: z.array(periodSchema).min(1),
    latestPeriod: periodSchema,
    generatedAt: z.string(),
  }),
  regions: z.array(z.object({ id: idSchema, name: z.string().min(1) })).min(1),
  products: z.array(z.object({ id: idSchema, name: z.string().min(1) })).min(1),
  markets: z
    .array(
      z.object({
        id: idSchema,
        name: z.string().min(1),
        iso3: z.string().regex(/^[A-Z]{3}$/),
        iso2: z.string().regex(/^[A-Z]{2}$/),
        regionId: idSchema,
        kpis: z.object({
          revenue: amountSchema,
          growthPct: z.number().finite(),
          sharePct: z.number().finite(),
          forecastAttainmentPct: z.number().finite(),
          status: z.enum(["on_track", "at_risk", "off_track"]),
          anomalies: z.array(
            z.object({
              period: periodSchema,
              type: z.string().min(1),
              note: z.string(),
            })
          ),
        }),
      })
    )
    .min(1),
  series: z.array(
    z.object({
      marketId: idSchema,
      productId: idSchema,
      period: periodSchema,
      actual: amountSchema,
      forecast: amountSchema,
      units: amountSchema,
      priorYear: amountSchema,
    })
  ),
})

type DatasetShape = z.infer<typeof datasetSchema>

function collectIds(
  ids: ReadonlyArray<string>,
  label: string,
  path: ReadonlyArray<PropertyKey>,
  ctx: z.RefinementCtx
): Set<string> {
  const seen = new Set<string>()
  ids.forEach((id, index) => {
    if (seen.has(id)) {
      ctx.addIssue({
        code: "custom",
        path: [...path, index],
        message: `Duplicate ${label} "${id}"`,
      })
    }
    seen.add(id)
  })
  return seen
}

function checkReferences(data: DatasetShape, ctx: z.RefinementCtx): void {
  const periods = collectIds(
    data.meta.periods,
    "period",
    ["meta", "periods"],
    ctx
  )
  const regionIds = collectIds(
    data.regions.map((region) => region.id),
    "region id",
    ["regions"],
    ctx
  )
  const productIds = collectIds(
    data.products.map((product) => product.id),
    "product id",
    ["products"],
    ctx
  )
  const marketIds = collectIds(
    data.markets.map((market) => market.id),
    "market id",
    ["markets"],
    ctx
  )

  data.meta.periods.forEach((period, index) => {
    if (index > 0 && period < data.meta.periods[index - 1]) {
      ctx.addIssue({
        code: "custom",
        path: ["meta", "periods", index],
        message: `Period "${period}" is out of chronological order`,
      })
    }
  })

  if (data.meta.periods.at(-1) !== data.meta.latestPeriod) {
    ctx.addIssue({
      code: "custom",
      path: ["meta", "latestPeriod"],
      message: `The latest period "${data.meta.latestPeriod}" is not the final month of the series`,
    })
  }

  data.markets.forEach((market, index) => {
    if (!regionIds.has(market.regionId)) {
      ctx.addIssue({
        code: "custom",
        path: ["markets", index, "regionId"],
        message: `Market "${market.id}" references unknown region "${market.regionId}"`,
      })
    }
    market.kpis.anomalies.forEach((anomaly, anomalyIndex) => {
      if (!periods.has(anomaly.period)) {
        ctx.addIssue({
          code: "custom",
          path: ["markets", index, "kpis", "anomalies", anomalyIndex, "period"],
          message: `Market "${market.id}" cites an anomaly for unknown period "${anomaly.period}"`,
        })
      }
    })
  })

  const factKeys = new Set<string>()
  data.series.forEach((row, index) => {
    const path = ["series", index]
    if (!marketIds.has(row.marketId)) {
      ctx.addIssue({
        code: "custom",
        path: [...path, "marketId"],
        message: `Fact row references unknown market "${row.marketId}"`,
      })
    }
    if (!productIds.has(row.productId)) {
      ctx.addIssue({
        code: "custom",
        path: [...path, "productId"],
        message: `Fact row references unknown product "${row.productId}"`,
      })
    }
    if (!periods.has(row.period)) {
      ctx.addIssue({
        code: "custom",
        path: [...path, "period"],
        message: `Fact row references unknown period "${row.period}"`,
      })
    }
    const key = factKey(row.marketId, row.productId, row.period)
    if (factKeys.has(key)) {
      ctx.addIssue({
        code: "custom",
        path,
        message: `Duplicate fact row for ${key}`,
      })
    }
    factKeys.add(key)
  })

  // Every market × product × month must be present so totals never sum a partial month.
  for (const marketId of marketIds) {
    for (const productId of productIds) {
      for (const period of periods) {
        const key = factKey(marketId, productId, period)
        if (!factKeys.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: ["series"],
            message: `Missing fact row for ${key}`,
          })
        }
      }
    }
  }
}

function factKey(marketId: string, productId: string, period: string): string {
  return `${marketId} × ${productId} × ${period}`
}

const referencedDatasetSchema = datasetSchema.superRefine(checkReferences)

export type Dataset = DatasetShape
export type Market = Dataset["markets"][number]
export type FactRow = Dataset["series"][number]
export type Period = string

export class DatasetValidationError extends Error {
  readonly issues: ReadonlyArray<string>

  constructor(issues: ReadonlyArray<string>) {
    super(`Dataset failed validation:\n- ${issues.join("\n- ")}`)
    this.name = "DatasetValidationError"
    this.issues = issues
  }
}

export function parseDataset(input: unknown): Dataset {
  const result = referencedDatasetSchema.safeParse(input)
  if (!result.success) {
    throw new DatasetValidationError(
      result.error.issues.map(
        (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`
      )
    )
  }
  return result.data
}
