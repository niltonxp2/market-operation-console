import { describe, expect, it } from "vitest"
import starterData from "../../frontend-assignment-starter-pack/data.json"
import { DatasetValidationError, parseDataset } from "./dataset"

type StarterData = typeof starterData

function starter(): StarterData {
  return structuredClone(starterData)
}

function rejectionOf(
  mutate: (data: StarterData) => void
): DatasetValidationError {
  const data = starter()
  mutate(data)
  try {
    parseDataset(data)
  } catch (error) {
    if (error instanceof DatasetValidationError) return error
    throw error
  }
  throw new Error("Expected the dataset to be rejected")
}

describe("parseDataset", () => {
  it("accepts the canonical starter dataset", () => {
    const dataset = parseDataset(starter())

    expect(dataset.meta.latestPeriod).toBe("2026-05")
    expect(dataset.markets).toHaveLength(13)
    expect(dataset.series).toHaveLength(1560)
  })

  it("rejects a market that references an unknown region", () => {
    const error = rejectionOf((data) => {
      data.markets[0].regionId = "atlantis"
    })

    expect(error.issues).toContainEqual(
      expect.stringContaining('unknown region "atlantis"')
    )
  })

  it.each([
    ["market", "marketId", "xx", 'unknown market "xx"'],
    ["product", "productId", "ghost", 'unknown product "ghost"'],
    ["period", "period", "2031-01", 'unknown period "2031-01"'],
  ] as const)(
    "rejects a fact row that references an unknown %s",
    (_reference, field, value, expected) => {
      const error = rejectionOf((data) => {
        data.series[42][field] = value
      })

      expect(error.issues).toContainEqual(expect.stringContaining(expected))
    }
  )

  it("rejects a latest period that is not the final month of the series", () => {
    const error = rejectionOf((data) => {
      data.meta.latestPeriod = "2026-04"
    })

    expect(error.issues).toContainEqual(
      expect.stringContaining('latest period "2026-04"')
    )
  })

  it("rejects a source anomaly cited for an unknown period", () => {
    const error = rejectionOf((data) => {
      const germany = data.markets.find((market) => market.id === "de")
      germany!.kpis.anomalies[0].period = "2019-03"
    })

    expect(error.issues).toContainEqual(
      expect.stringContaining('anomaly for unknown period "2019-03"')
    )
  })

  it("rejects a duplicated fact row instead of double counting it", () => {
    const error = rejectionOf((data) => {
      data.series.push({ ...data.series[0] })
    })

    expect(error.issues).toContainEqual(
      expect.stringContaining("Duplicate fact row for us × veltrix × 2024-06")
    )
  })

  it("rejects a missing fact row instead of summing a partial month", () => {
    const error = rejectionOf((data) => {
      data.series = data.series.filter(
        (row) =>
          !(
            row.marketId === "de" &&
            row.productId === "veltrix" &&
            row.period === "2026-03"
          )
      )
    })

    expect(error.issues).toContainEqual(
      expect.stringContaining("Missing fact row for de × veltrix × 2026-03")
    )
  })

  it.each([
    [
      "region",
      (data: StarterData) => data.regions.push({ ...data.regions[0] }),
      'Duplicate region id "na"',
    ],
    [
      "product",
      (data: StarterData) => data.products.push({ ...data.products[0] }),
      'Duplicate product id "veltrix"',
    ],
    [
      "market",
      (data: StarterData) =>
        data.markets.push(structuredClone(data.markets[0])),
      'Duplicate market id "us"',
    ],
    [
      "period",
      (data: StarterData) => data.meta.periods.unshift("2024-06"),
      'Duplicate period "2024-06"',
    ],
  ] as const)(
    "rejects a duplicate %s identifier",
    (_kind, mutate, expected) => {
      const error = rejectionOf(mutate)

      expect(error.issues).toContainEqual(expect.stringContaining(expected))
    }
  )

  it("rejects months that are out of chronological order", () => {
    const error = rejectionOf((data) => {
      const [first, second] = data.meta.periods
      data.meta.periods[0] = second
      data.meta.periods[1] = first
    })

    expect(error.issues).toContainEqual(
      expect.stringContaining('Period "2024-06" is out of chronological order')
    )
  })
})
