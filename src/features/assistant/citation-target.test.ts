import { describe, expect, it } from "vitest"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import { citationSearch, resolveCitation } from "./citation-target"
import fixtures from "./fixtures.json"
import type { Citation } from "./chat-contract"

const dataset = parseDataset(starterData)

describe("resolveCitation", () => {
  it("resolves a market citation to its canonical region, market and month", () => {
    expect(
      resolveCitation(dataset, { marketId: "de", period: "2026-03" })
    ).toEqual({
      resolved: true,
      scope: { regionId: "eu", marketId: "de" },
      period: "2026-03",
    })
  })

  it("resolves product, region and portfolio citations", () => {
    expect(
      resolveCitation(dataset, {
        marketId: "de",
        productId: "nuvora",
        period: "2026-03",
      })
    ).toMatchObject({
      scope: { regionId: "eu", marketId: "de", productId: "nuvora" },
    })
    expect(
      resolveCitation(dataset, { regionId: "apac", period: "2026-05" })
    ).toMatchObject({ scope: { regionId: "apac" } })
    expect(resolveCitation(dataset, { period: "2026-05" })).toMatchObject({
      resolved: true,
      scope: {},
    })
  })

  it.each([
    [{ marketId: "atlantis", period: "2026-05" }],
    [{ marketId: "DE", period: "2026-05" }],
    [{ regionId: "mars", period: "2026-05" }],
    [{ marketId: "de", regionId: "apac", period: "2026-05" }],
    [{ marketId: "de", productId: "unknown", period: "2026-05" }],
    [{ marketId: "de", period: "2023-01" }],
    [{ marketId: "de" }],
  ])("leaves %o unresolved rather than widening its scope", (citation) => {
    expect(resolveCitation(dataset, citation)).toMatchObject({
      resolved: false,
    })
  })

  it("resolves every fixture citation", () => {
    const citations = fixtures.fixtures.flatMap(
      (fixture): Array<Citation> => fixture.answer.citations
    )
    expect(citations.length).toBeGreaterThan(0)
    for (const citation of citations) {
      expect(resolveCitation(dataset, citation)).toMatchObject({
        resolved: true,
      })
    }
  })
})

describe("citationSearch", () => {
  it("selects the cited scope and month and discards conflicting filters", () => {
    const target = resolveCitation(dataset, {
      regionId: "apac",
      period: "2026-03",
    })
    if (!target.resolved) throw new Error("expected a resolved citation")
    expect(
      citationSearch(dataset, target, {
        month: "2025-12",
        view: "analyst",
        region: "eu",
        market: "de",
        product: "veltrix",
        kpi: "growth",
        peers: "de,gb",
      })
    ).toEqual({
      month: "2026-03",
      view: "analyst",
      region: "apac",
      kpi: "growth",
      peers: "de,gb",
    })
  })

  it("omits the latest month, which is the default", () => {
    const target = resolveCitation(dataset, {
      marketId: "de",
      period: dataset.meta.latestPeriod,
    })
    if (!target.resolved) throw new Error("expected a resolved citation")
    expect(citationSearch(dataset, target, { month: "2026-03" })).toEqual({
      region: "eu",
      market: "de",
    })
  })
})
