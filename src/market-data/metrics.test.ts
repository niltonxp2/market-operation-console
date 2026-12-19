import { describe, expect, it } from "vitest"
import starterData from "../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "./dataset"
import {
  marketSourceSnapshot,
  portfolioSummary,
  scopeBreakdown,
  scopeSummary,
  topMovers,
} from "./metrics"

const dataset = parseDataset(starterData)

describe("portfolioSummary", () => {
  it("derives attainment from summed actual and forecast, not from market ratios", () => {
    const summary = portfolioSummary(dataset, "2026-05")

    expect(summary.totals.actual).toBe(22_850_419)
    expect(summary.totals.forecast).toBe(22_748_448)
    expect(summary.attainment).toBeCloseTo(1.0045, 4)
  })

  it("derives year-on-year growth and forecast variance from summed facts", () => {
    const summary = portfolioSummary(dataset, "2026-05")

    expect(summary.growth).toBeCloseTo(0.0731, 4)
    expect(summary.variance).toBeCloseTo(0.0045, 4)
  })

  it("marks ratios unavailable when their summed denominator is zero", () => {
    const data = structuredClone(starterData)
    for (const row of data.series) {
      if (row.period === "2026-05") {
        row.forecast = 0
        row.priorYear = 0
      }
    }

    const summary = portfolioSummary(parseDataset(data), "2026-05")

    expect(summary.growth).toBeNull()
    expect(summary.attainment).toBeNull()
    expect(summary.variance).toBeNull()
  })
})

describe("source status and share", () => {
  it("counts at-risk and off-track source flags separately in the latest month", () => {
    expect(portfolioSummary(dataset, "2026-05").statusCounts).toEqual({
      available: true,
      value: { atRisk: 4, offTrack: 2 },
    })
  })

  it("does not present the latest status snapshot as a historical count", () => {
    expect(portfolioSummary(dataset, "2026-04").statusCounts).toMatchObject({
      available: false,
    })
  })

  it("reports a market's source status and share only for the latest month", () => {
    expect(marketSourceSnapshot(dataset, "de", "2026-05")).toEqual({
      available: true,
      value: { status: "off_track", sharePct: 8.9 },
    })
    expect(marketSourceSnapshot(dataset, "de", "2026-03")).toMatchObject({
      available: false,
    })
    expect(
      marketSourceSnapshot(dataset, "de", "2026-05", "veltrix")
    ).toMatchObject({ available: false })
  })
})

describe("topMovers", () => {
  it("ranks markets by calculated year-on-year growth, keeping gains and declines apart", () => {
    const movers = topMovers(dataset, "2026-05", 3)

    expect(movers.gainers.map((move) => move.marketId)).toEqual([
      "cn",
      "fr",
      "ca",
    ])
    expect(movers.decliners.map((move) => move.marketId)).toEqual(["de", "es"])
    expect(movers.decliners[0].growth).toBeCloseTo(-0.0973, 4)
  })
})

describe("scopeSummary", () => {
  it("sums a region's facts before deriving its ratios", () => {
    const summary = scopeSummary(dataset, { regionId: "eu" }, "2026-05")

    expect(summary.totals).toEqual({
      actual: 7_057_380,
      forecast: 7_398_806,
      priorYear: 6_937_825,
      units: 32_030,
    })
    expect(summary.attainment).toBeCloseTo(0.9539, 4)
    expect(summary.growth).toBeCloseTo(0.0172, 4)
  })

  it("narrows a market to one product in the selected month", () => {
    const market = scopeSummary(
      dataset,
      { regionId: "eu", marketId: "de" },
      "2026-03"
    )
    const product = scopeSummary(
      dataset,
      { regionId: "eu", marketId: "de", productId: "veltrix" },
      "2026-03"
    )

    expect(market.totals.actual).toBe(1_211_930)
    expect(market.growth).toBeCloseTo(-0.3105, 4)
    expect(product.totals.actual).toBe(427_196)
    expect(product.attainment).toBeCloseTo(0.9254, 4)
  })

  it("applies a product filter above market scope", () => {
    const summary = scopeSummary(
      dataset,
      { regionId: "eu", productId: "calyx" },
      "2026-05"
    )

    expect(summary.totals.actual).toBe(980_659)
    expect(summary.growth).toBeCloseTo(0.039, 4)
  })

  it("counts source flags within the region in the latest month only", () => {
    expect(
      scopeSummary(dataset, { regionId: "eu" }, "2026-05").statusCounts
    ).toEqual({ available: true, value: { atRisk: 3, offTrack: 2 } })
  })

  it("does not attribute source status to a product slice", () => {
    expect(
      scopeSummary(dataset, { productId: "calyx" }, "2026-05").statusCounts
    ).toMatchObject({ available: false })
  })
})

describe("scopeBreakdown", () => {
  it("breaks the portfolio down by region", () => {
    const rows = scopeBreakdown(dataset, {}, "2026-05")

    expect(rows.map((row) => [row.name, row.totals.actual])).toEqual([
      ["North America", 4_379_988],
      ["Europe", 7_057_380],
      ["APAC", 9_491_556],
      ["LATAM", 1_921_495],
    ])
    expect(rows[1].scope).toEqual({ regionId: "eu" })
  })

  it("breaks a region down by market, keeping a product filter", () => {
    const rows = scopeBreakdown(
      dataset,
      { regionId: "eu", productId: "calyx" },
      "2026-05"
    )

    expect(rows.map((row) => row.id)).toEqual(["de", "gb", "fr", "it", "es"])
    expect(rows[0].scope).toEqual({
      regionId: "eu",
      marketId: "de",
      productId: "calyx",
    })
    expect(rows.reduce((sum, row) => sum + row.totals.actual, 0)).toBe(980_659)
  })

  it("breaks a market down by product, and stops at the product", () => {
    const rows = scopeBreakdown(
      dataset,
      { regionId: "eu", marketId: "de" },
      "2026-05"
    )

    expect(rows.map((row) => [row.id, row.totals.actual])).toEqual([
      ["veltrix", 574_449],
      ["nuvora", 404_995],
      ["orbispan", 321_556],
      ["calyx", 228_713],
      ["zephyra", 146_873],
    ])
    expect(
      scopeBreakdown(
        dataset,
        { regionId: "eu", marketId: "de", productId: "calyx" },
        "2026-05"
      )
    ).toEqual([])
  })
})
