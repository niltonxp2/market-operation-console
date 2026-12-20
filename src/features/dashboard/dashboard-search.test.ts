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

  it("keeps a non-default map KPI and omits revenue, the default, or an unknown KPI", () => {
    expect(normalizeDashboardSearch(dataset, { kpi: "attainment" })).toEqual({
      kpi: "attainment",
    })
    expect(normalizeDashboardSearch(dataset, { kpi: "revenue" })).toEqual({})
    expect(normalizeDashboardSearch(dataset, { kpi: "share" })).toEqual({})
  })

  it("keeps a peer set of one kind in dataset order, dropping unknown, repeated, mixed and excess ids", () => {
    expect(
      normalizeDashboardSearch(dataset, { peers: "fr,atlantis,de,fr,eu" })
    ).toEqual({ peers: "de,fr" })
    expect(
      normalizeDashboardSearch(dataset, { peers: "x,apac,de,eu" })
    ).toEqual({ peers: "eu,apac" })
    expect(
      normalizeDashboardSearch(dataset, { peers: "mx,br,in,cn,jp,au,us" })
    ).toEqual({ peers: "jp,cn,in,br,mx" })
    expect(normalizeDashboardSearch(dataset, { peers: "atlantis," })).toEqual(
      {}
    )
    expect(normalizeDashboardSearch(dataset, { peers: ["de"] })).toEqual({})
  })
})
