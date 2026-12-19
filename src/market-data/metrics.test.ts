import { describe, expect, it } from "vitest"
import starterData from "../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "./dataset"
import {
  marketSourceSnapshot,
  portfolioRevenue,
  portfolioSummary,
  topMovers,
} from "./metrics"

const dataset = parseDataset(starterData)

describe("portfolioRevenue", () => {
  it("sums actual revenue across every market and product for a month", () => {
    expect(portfolioRevenue(dataset, "2026-05")).toBe(22_850_419)
  })
})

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
