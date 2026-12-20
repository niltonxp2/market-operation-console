import { describe, expect, it } from "vitest"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import {
  axisPosition,
  niceDomain,
  peerComparison,
} from "./peer-comparison-data"

const dataset = parseDataset(starterData)

function metric(comparison: ReturnType<typeof peerComparison>, key: string) {
  const found = comparison.metrics.find((candidate) => candidate.key === key)
  if (!found) throw new Error(`Missing metric ${key}`)
  return found
}

describe("peerComparison", () => {
  it("compares markets on summed facts for the selected month, with source share in the latest month", () => {
    const comparison = peerComparison(
      dataset,
      { kind: "market", ids: ["de", "fr"] },
      "2026-05",
      undefined
    )
    expect(comparison.peers.map((peer) => peer.scope)).toEqual([
      { regionId: "eu", marketId: "de" },
      { regionId: "eu", marketId: "fr" },
    ])
    expect(metric(comparison, "revenue").values).toEqual([
      { available: true, value: 1676586 },
      { available: true, value: 1607657 },
    ])
    expect(metric(comparison, "revenue").domain).toEqual([0, 2000000])
    const share = metric(comparison, "share")
    expect(share.values.map((fact) => fact.available && fact.value)).toEqual([
      0.089, 0.257,
    ])
    expect(share.domain).toEqual([0, 0.3])
  })

  it("identifies share as unavailable and unplotted for a historical month, a product slice or regions", () => {
    const historical = metric(
      peerComparison(
        dataset,
        { kind: "market", ids: ["de"] },
        "2026-03",
        undefined
      ),
      "share"
    )
    const slice = metric(
      peerComparison(
        dataset,
        { kind: "market", ids: ["de"] },
        "2026-05",
        "calyx"
      ),
      "share"
    )
    const regions = metric(
      peerComparison(
        dataset,
        { kind: "region", ids: ["eu", "apac"] },
        "2026-05",
        undefined
      ),
      "share"
    )
    for (const share of [historical, slice, regions]) {
      expect(share.domain).toBeNull()
      expect(share.values.every((fact) => !fact.available)).toBe(true)
    }
    expect(historical.unplottedReason).toMatch(/latest month only/)
    expect(slice.unplottedReason).toMatch(/whole markets, not product slices/)
    expect(regions.unplottedReason).toMatch(/markets, not regions/)
  })

  it("applies the product filter to every peer", () => {
    const comparison = peerComparison(
      dataset,
      { kind: "region", ids: ["eu", "apac"] },
      "2026-05",
      "calyx"
    )
    expect(comparison.peers[0].scope).toEqual({
      regionId: "eu",
      productId: "calyx",
    })
    expect(metric(comparison, "revenue").values).toEqual([
      { available: true, value: 980659 },
      { available: true, value: 1288973 },
    ])
  })
})

describe("niceDomain", () => {
  it("covers every value and the anchor with readable bounds", () => {
    expect(niceDomain([-0.31, 0.07, 0.129], 0)).toEqual([-0.4, 0.2])
    expect(niceDomain([0.922, 0.965, 1.038], 1)).toEqual([0.9, 1.05])
    expect(niceDomain([0.95, 0.97], 1)).toEqual([0.94, 1])
    expect(niceDomain([0, 0], 0)).toEqual([0, 1])
  })

  it("places values from the centre (0) to the outer ring (100)", () => {
    expect(axisPosition(-0.4, [-0.4, 0.2])).toBe(0)
    expect(axisPosition(0.2, [-0.4, 0.2])).toBe(100)
    expect(axisPosition(1, [0.9, 1.05])).toBeCloseTo(66.667, 2)
  })
})
