import { describe, expect, it } from "vitest"
import starterData from "../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "./dataset"
import { portfolioRevenue } from "./metrics"

describe("portfolioRevenue", () => {
  it("sums actual revenue across every market and product for a month", () => {
    const dataset = parseDataset(starterData)

    expect(portfolioRevenue(dataset, "2026-05")).toBe(22_850_419)
  })
})
