import { describe, expect, it } from "vitest"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import { countryForMarket } from "./market-map-geometry"

const dataset = parseDataset(starterData)

describe("countryForMarket", () => {
  it("joins every market in the canonical dataset to its own map country", () => {
    const joined = dataset.markets.map((market) => ({
      market: market.name,
      country: countryForMarket(market),
    }))

    expect(joined).toHaveLength(13)
    for (const { market, country } of joined) {
      expect(country, market).toBeDefined()
      expect(country?.path, market).not.toBe("")
    }
    const countryIds = new Set(joined.map(({ country }) => country?.id))
    expect(countryIds.size).toBe(13)
    expect(
      joined.find(({ market }) => market === "Germany")?.country?.name
    ).toBe("Germany")
  })
})
