import { describe, expect, it } from "vitest"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import { normalizeDashboardSearch } from "./dashboard-search"

const dataset = parseDataset(starterData)

describe("normalizeDashboardSearch", () => {
  it("keeps a valid month, analyst view, drill path and product", () => {
    expect(
      normalizeDashboardSearch(dataset, {
        month: "2026-03",
        view: "analyst",
        region: "eu",
        market: "de",
        product: "veltrix",
      })
    ).toEqual({
      month: "2026-03",
      view: "analyst",
      region: "eu",
      market: "de",
      product: "veltrix",
    })
  })

  it("omits the defaults: the latest month and the executive view", () => {
    expect(
      normalizeDashboardSearch(dataset, { month: "2026-05", view: "executive" })
    ).toEqual({})
  })

  it("drops malformed, unknown and non-string values", () => {
    expect(
      normalizeDashboardSearch(dataset, {
        month: "2031-13",
        view: "dense",
        region: 42,
        market: "atlantis",
        product: ["veltrix"],
        unsupported: "x",
      })
    ).toEqual({})
  })

  it("drops a month outside the dataset's horizon", () => {
    expect(normalizeDashboardSearch(dataset, { month: "2024-05" })).toEqual({})
  })

  it("derives the region from the market when it is missing or incompatible", () => {
    expect(normalizeDashboardSearch(dataset, { market: "jp" })).toEqual({
      region: "apac",
      market: "jp",
    })
    expect(
      normalizeDashboardSearch(dataset, { region: "latam", market: "de" })
    ).toEqual({ region: "eu", market: "de" })
  })

  it("keeps a valid product filter above market scope and the region when the market is unknown", () => {
    expect(
      normalizeDashboardSearch(dataset, {
        region: "eu",
        market: "atlantis",
        product: "calyx",
      })
    ).toEqual({ region: "eu", product: "calyx" })
  })
})
