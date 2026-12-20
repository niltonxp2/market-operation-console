import { describe, expect, it } from "vitest"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import { scopeBreakdown, scopeSummary, scopeTrend } from "@/market-data/metrics"
import { loadFixtures, pickFixture } from "./fixture-service"
import type { Scope } from "@/market-data/metrics"

const dataset = parseDataset(starterData)
const fixtures = loadFixtures()
const latest = dataset.meta.latestPeriod

const usd = (value: number) => `$${Math.abs(value).toLocaleString("en-US")}`
const pct = (ratio: number | null, digits: number) =>
  `${Math.abs(ratio! * 100).toFixed(digits)}%`

const summary = (scope: Scope, period = latest) =>
  scopeSummary(dataset, scope, period)
const gap = (scope: Scope) => {
  const { actual, forecast } = summary(scope).totals
  return actual - forecast
}
const change = (from: number, to: number) => (to - from) / from
const deActual = (period: string) =>
  summary({ marketId: "de" }, period).totals.actual

function text(id: string): string {
  const fixture = fixtures.fixtures.find((candidate) => candidate.id === id)
  return fixture!.answer.text
}

function marketsWithStatus(status: string) {
  return dataset.markets.filter((market) => market.kpis.status === status)
}

describe("corrected fixture figures agree with the dataset", () => {
  const portfolio = summary({})
  const apac = summary({ regionId: "apac" })
  const europe = summary({ regionId: "eu" })
  const shortfalls = scopeBreakdown(dataset, { regionId: "eu" }, latest)
    .concat(
      ...["na", "apac", "latam"].map((regionId) =>
        scopeBreakdown(dataset, { regionId }, latest)
      )
    )
    .map((row) => ({
      id: row.id,
      name: row.name,
      gap: row.totals.actual - row.totals.forecast,
    }))
    .filter((row) => row.gap < 0)
    .sort((a, b) => a.gap - b.gap)

  it("reports May 2026 portfolio revenue, forecast and attainment with no net miss", () => {
    expect(latest).toBe("2026-05")
    expect(portfolio.totals.actual).toBeGreaterThan(portfolio.totals.forecast)
    const figures = [
      usd(portfolio.totals.actual),
      usd(portfolio.totals.forecast),
      pct(portfolio.attainment, 2),
    ]
    expect(figures).toEqual(["$22,850,419", "$22,748,448", "100.45%"])
    for (const id of ["forecast-gap", "summary-long"]) {
      for (const figure of figures) expect(text(id)).toContain(figure)
      expect(text(id)).toContain("no net forecast miss")
    }
    expect(text("summary-long")).toContain(pct(portfolio.growth, 2))
    expect(text("forecast-gap")).toContain(usd(gap({ regionId: "apac" })))
  })

  it("counts four at-risk and two off-track markets", () => {
    const atRisk = marketsWithStatus("at_risk")
    const offTrack = marketsWithStatus("off_track")
    expect(portfolio.statusCounts).toEqual({
      available: true,
      value: { atRisk: 4, offTrack: 2 },
    })
    for (const id of ["at-risk", "summary-long"]) {
      expect(text(id)).toContain("two off track and four at risk")
      for (const market of [...atRisk, ...offTrack]) {
        expect(text(id)).toContain(market.name)
      }
    }
    const spain = summary({ marketId: "es" })
    const germany = summary({ marketId: "de" })
    expect(text("at-risk")).toContain(
      `Germany reached ${pct(germany.attainment, 2)} of its forecast and fell ${pct(germany.growth, 2)}`
    )
    expect(text("at-risk")).toContain(
      `beat its forecast at ${pct(spain.attainment, 2)} but fell ${pct(spain.growth, 2)}`
    )
  })

  it("names Germany and the UK as the largest market-level dollar shortfalls", () => {
    expect(shortfalls.slice(0, 2).map((row) => row.id)).toEqual(["de", "gb"])
    const [germany, uk] = shortfalls
    for (const id of ["at-risk", "forecast-gap"]) {
      expect(text(id)).toContain(`Germany (${usd(germany.gap)})`)
      expect(text(id)).toContain(`United Kingdom (${usd(uk.gap)})`)
    }
    for (const id of ["apac-vs-europe", "summary-long"]) {
      expect(text(id)).toMatch(
        /Germany and the United Kingdom have (the|its) largest shortfalls/
      )
    }
  })

  it("compares APAC with Europe using calculated regional measures", () => {
    const answer = text("apac-vs-europe")
    for (const region of [apac, europe]) {
      expect(answer).toContain(usd(region.totals.actual))
      expect(answer).toContain(usd(region.totals.forecast))
      expect(answer).toContain(pct(region.attainment, 2))
      expect(answer).toContain(pct(region.growth, 2))
    }
    expect(answer).toContain(
      `China at ${pct(summary({ marketId: "cn" }).attainment, 2)}`
    )
    expect(apac.statusCounts).toEqual({
      available: true,
      value: { atRisk: 0, offTrack: 0 },
    })
    const europeanMarkets = dataset.markets.filter((m) => m.regionId === "eu")
    expect(europeanMarkets).toHaveLength(5)
    expect(europeanMarkets.every((m) => m.kpis.status !== "on_track")).toBe(
      true
    )
  })

  it("describes Germany's March dip without attributing a cause", () => {
    const answer = text("germany-dip")
    const march = summary({ marketId: "de" }, "2026-03")
    expect(answer).toContain(usd(march.totals.actual))
    expect(answer).toContain(
      `${pct(change(deActual("2026-02"), march.totals.actual), 1)} below February`
    )
    expect(answer).toContain(`${pct(march.growth, 1)} below March 2025`)
    expect(answer).toContain(usd(deActual("2026-04")))
    expect(answer).toContain(
      `May is still ${pct(summary({ marketId: "de" }).growth, 1)} below`
    )

    const productFalls = dataset.products.map((product) =>
      change(
        summary({ marketId: "de", productId: product.id }, "2026-02").totals
          .actual,
        summary({ marketId: "de", productId: product.id }, "2026-03").totals
          .actual
      )
    )
    expect(productFalls.every((fall) => fall < 0)).toBe(true)
    expect(answer).toContain(
      `between ${pct(Math.max(...productFalls), 1)} and ${pct(Math.min(...productFalls), 1)}`
    )

    const attainments = scopeTrend(dataset, { marketId: "de" })
      .filter((point) => point.period >= "2026-01")
      .map((point) => point.actual / point.forecast)
    expect(answer).toContain(
      `between ${pct(Math.min(...attainments), 1)} and ${pct(Math.max(...attainments), 1)}`
    )
    expect(answer).toContain("not its cause")
  })

  it("acknowledges missing quarter coverage and unknown causes", () => {
    expect(dataset.meta.periods).not.toContain("2026-06")
    expect(text("at-risk")).toContain("no June figures")
    expect(text("summary-long")).toContain(
      "only two months of the current quarter"
    )
    expect(text("forecast-gap")).toContain("can't explain why")
    expect(text("summary-long")).toContain("does not record the causes")
  })
})

describe("fixture citations", () => {
  const all = [
    fixtures.default,
    fixtures.outOfHorizon,
    fixtures.unsupportedPeriod,
    ...fixtures.fixtures,
  ]
  const ids = (items: ReadonlyArray<{ id: string }>) =>
    new Set(items.map((item) => item.id))
  const markets = ids(dataset.markets)
  const regions = ids(dataset.regions)
  const products = ids(dataset.products)
  const periods = new Set(dataset.meta.periods)

  it("use canonical market, region, product and month identifiers", () => {
    for (const fixture of all) {
      for (const citation of fixture.answer.citations) {
        if (citation.marketId) expect(markets).toContain(citation.marketId)
        if (citation.regionId) expect(regions).toContain(citation.regionId)
        if (citation.productId) expect(products).toContain(citation.productId)
        if (citation.period) expect(periods).toContain(citation.period)
      }
      for (const period of fixture.periods ?? []) {
        expect(periods).toContain(period)
      }
    }
  })
})

describe("scenario routing", () => {
  const route = (question: string) => pickFixture(question).id

  it("answers the documented scenarios", () => {
    expect(route("Which markets are at risk this quarter?")).toBe("at-risk")
    expect(route("Which markets need attention?")).toBe("at-risk")
    expect(route("Why did Germany dip in March?")).toBe("germany-dip")
    expect(route("How does APAC compare with Europe?")).toBe("apac-vs-europe")
    expect(route("What's driving the portfolio's forecast gap?")).toBe(
      "forecast-gap"
    )
    expect(route("Give me a full summary of portfolio health.")).toBe(
      "summary-long"
    )
  })

  it("keeps the low-confidence, abstention and error demo cases", () => {
    expect(pickFixture("Tell me a joke").kind).toBe("low_confidence")
    expect(pickFixture("Will sales grow next year?").kind).toBe("abstain")
    expect(pickFixture("force error").kind).toBe("error")
  })

  it("accepts dates the answer describes", () => {
    expect(route("Which markets were at risk in May 2026?")).toBe("at-risk")
    expect(route("Germany in 2026-03")).toBe("germany-dip")
    expect(route("Germany between January and April 2026")).toBe("germany-dip")
    expect(route("Which markets may need attention?")).toBe("at-risk")
  })

  it("declines dates within the horizon that the answer does not describe", () => {
    expect(route("Which markets were at risk in 2025?")).toBe(
      "unsupported-period"
    )
    expect(route("Why did Germany dip in March 2025?")).toBe(
      "unsupported-period"
    )
    expect(route("How did APAC compare with Europe last quarter?")).toBe(
      "unsupported-period"
    )
    expect(route("Forecast gap in December")).toBe("unsupported-period")
  })

  it("declines dates outside the horizon", () => {
    for (const question of [
      "Which markets were at risk in 2023?",
      "Why did Germany dip in January 2024?",
      "How will APAC compare with Europe in 2027?",
      "What is the forecast gap next quarter?",
      "Summary for Q3 2026",
    ]) {
      expect(route(question)).toBe("out-of-horizon")
    }
  })
})
