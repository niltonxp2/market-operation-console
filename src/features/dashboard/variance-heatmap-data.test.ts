import { describe, expect, it } from "vitest"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import { varianceBand, varianceHeatmapData } from "./variance-heatmap-data"

const dataset = parseDataset(starterData)

describe("varianceBand", () => {
  it("separates exact zero, tiny variance, the strong threshold and unavailable", () => {
    expect(varianceBand(0)).toBe("zero")
    expect(varianceBand(-0.0001)).toBe("negative")
    expect(varianceBand(0.0001)).toBe("positive")
    expect(varianceBand(-0.05)).toBe("strongNegative")
    expect(varianceBand(0.05)).toBe("strongPositive")
    expect(varianceBand(null)).toBe("unavailable")
  })
})

describe("varianceHeatmapData", () => {
  it("keeps the selected market's region in view and opens cells with the product filter", () => {
    const data = varianceHeatmapData(dataset, {
      regionId: "eu",
      marketId: "de",
      productId: "calyx",
    })

    expect(data.regionId).toBe("eu")
    expect(data.rows.map((row) => row.market.id)).toEqual([
      "de",
      "gb",
      "fr",
      "it",
      "es",
    ])
    expect(data.rows[0].scope).toEqual({
      regionId: "eu",
      marketId: "de",
      productId: "calyx",
    })
    expect(data.rows[0].cells).toHaveLength(dataset.meta.periods.length)
  })

  it("counts persistent shortfalls and attaches source anomalies to their month only", () => {
    const germany = varianceHeatmapData(dataset, {}).rows.find(
      (row) => row.market.id === "de"
    )

    expect(germany?.monthsBelowForecast).toBe(24)
    expect(germany?.monthsAvailable).toBe(24)
    const flagged = germany?.cells.filter((cell) => cell.anomalies.length > 0)
    expect(flagged?.map((cell) => cell.period)).toEqual(["2026-03"])
    expect(flagged?.[0].band).toBe("strongNegative")
  })

  it("leaves a zero-forecast month unavailable and out of the shortfall count", () => {
    const data = structuredClone(starterData)
    for (const row of data.series) {
      if (row.marketId === "de" && row.period === "2026-05") row.forecast = 0
    }

    const germany = varianceHeatmapData(parseDataset(data), {}).rows.find(
      (row) => row.market.id === "de"
    )

    expect(germany?.cells.at(-1)).toMatchObject({
      period: "2026-05",
      variance: null,
      band: "unavailable",
    })
    expect(germany?.monthsBelowForecast).toBe(23)
    expect(germany?.monthsAvailable).toBe(23)
  })
})
