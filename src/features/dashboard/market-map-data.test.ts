import { describe, expect, it } from "vitest"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import { marketMapData, niceStep } from "./market-map-data"

const dataset = parseDataset(starterData)
const format = { locale: "en-US", currency: "USD" }

function readingFor(data: ReturnType<typeof marketMapData>, marketId: string) {
  return data.readings.find((reading) => reading.market.id === marketId)
}

describe("marketMapData", () => {
  it("compares only the region's markets and keeps the rest as context", () => {
    const data = marketMapData(
      dataset,
      { regionId: "eu", productId: "calyx" },
      "2026-03",
      "growth",
      format
    )

    expect(data.readings.map((reading) => reading.market.id)).toEqual([
      "de",
      "gb",
      "fr",
      "it",
      "es",
    ])
    expect(data.outsideScope).toHaveLength(8)
    expect(readingFor(data, "de")?.scope).toEqual({
      regionId: "eu",
      marketId: "de",
      productId: "calyx",
    })
  })

  it("puts a market exactly on forecast in its own class, not above or below", () => {
    const data = structuredClone(starterData)
    for (const row of data.series) {
      if (row.marketId === "de" && row.period === "2026-05") {
        row.forecast = row.actual
      }
    }

    const map = marketMapData(
      parseDataset(data),
      {},
      "2026-05",
      "attainment",
      format
    )

    expect(readingFor(map, "de")).toMatchObject({
      formattedValue: "100.00%",
      band: { label: "Exactly on forecast" },
    })
  })

  it("leaves a zero-denominator KPI unavailable instead of classing it", () => {
    const data = structuredClone(starterData)
    for (const row of data.series) {
      if (row.marketId === "de" && row.period === "2026-05") row.priorYear = 0
    }

    const map = marketMapData(
      parseDataset(data),
      {},
      "2026-05",
      "growth",
      format
    )

    expect(readingFor(map, "de")).toMatchObject({
      value: null,
      formattedValue: "Unavailable",
      band: null,
    })
  })

  it("puts the largest revenue in the top class of a legend that starts at zero", () => {
    const map = marketMapData(dataset, {}, "2026-05", "revenue", format)

    // Intl separates the currency code with a non-breaking space.
    const labels = map.bands.map((band) => band.label.replace(/\s/g, " "))
    expect(labels).toEqual([
      "Under USD 800K",
      "USD 800K to under USD 1.6M",
      "USD 1.6M to under USD 2.4M",
      "USD 2.4M to under USD 3.2M",
      "USD 3.2M or more",
    ])
    expect(readingFor(map, "cn")?.band).toBe(map.bands[4])
  })
})

describe("niceStep", () => {
  it("rounds up to a readable step", () => {
    expect(niceStep(755_377)).toBe(800_000)
    expect(niceStep(120)).toBe(150)
    expect(niceStep(0)).toBe(1)
  })
})
