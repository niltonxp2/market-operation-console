// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import { MarketAlerts } from "./market-alerts"
import type { AlertRule, AlertStorage } from "./alert-rule"

const dataset = parseDataset(starterData)

// jsdom has no ResizeObserver; Radix Checkbox only uses it to size its bubble input.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

/** Storage whose writes stay pending until the test settles them, like a slow or failing browser store. */
function controlledStorage(initial: AlertRule | null = null) {
  let persisted = initial
  const writes: Array<{
    rule: AlertRule | null
    succeed: () => void
    fail: (error: Error) => void
  }> = []
  const storage: AlertStorage = {
    load: () => Promise.resolve(persisted),
    save: (rule) =>
      new Promise<void>((resolve, reject) => {
        writes.push({
          rule,
          succeed: () => {
            persisted = rule
            resolve()
          },
          fail: reject,
        })
      }),
  }
  return {
    storage,
    persisted: () => persisted,
    /** Writes started so far, in order. */
    writes,
    async settle(index: number, outcome: "succeed" | Error) {
      await act(async () => {
        const write = writes[index]
        if (outcome === "succeed") write.succeed()
        else write.fail(outcome)
        // Let the save queue move on to its next write.
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
    },
  }
}

async function renderAlerts(
  storage: AlertStorage,
  matchDetail?: "table" | "summary"
) {
  const rootRoute = createRootRoute()
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => (
      <MarketAlerts
        dataset={dataset}
        period="2026-05"
        locale="en-US"
        storage={storage}
        matchDetail={matchDetail}
      />
    ),
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(<RouterProvider router={router} />)
  await screen.findByRole("button", { name: "Save alert rule" })
}

function setCondition(
  kpi: "Growth" | "Attainment",
  threshold: string | undefined
) {
  const checkbox = screen.getByRole("checkbox", {
    name: kpi === "Growth" ? /growth vs prior year/i : /forecast attainment/i,
  })
  const enabled = checkbox.getAttribute("aria-checked") === "true"
  if (enabled !== (threshold !== undefined)) fireEvent.click(checkbox)
  if (threshold !== undefined) {
    fireEvent.change(
      screen.getByRole("textbox", { name: `${kpi} threshold (%)` }),
      { target: { value: threshold } }
    )
  }
}

async function save() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save alert rule" }))
  })
}

afterEach(cleanup)

describe("MarketAlerts", () => {
  it("explains invalid inputs inline and persists nothing", async () => {
    const store = controlledStorage()
    await renderAlerts(store.storage)

    await save()
    expect(
      await screen.findByText("Enable at least one condition.")
    ).toBeTruthy()

    setCondition("Growth", "abc")
    await save()
    const growthInput = screen.getByRole("textbox", {
      name: "Growth threshold (%)",
    })
    expect(growthInput.getAttribute("aria-invalid")).toBe("true")
    expect(
      screen.getByText("Enter the growth threshold as a finite number.")
    ).toBeTruthy()

    setCondition("Growth", "1e999")
    await save()
    expect(
      screen.getByText("Enter the growth threshold as a finite number.")
    ).toBeTruthy()

    setCondition("Growth", undefined)
    setCondition("Attainment", "")
    await save()
    expect(
      screen.getByText("Enter the attainment threshold as a finite number.")
    ).toBeTruthy()

    expect(store.writes).toHaveLength(0)
    expect(screen.queryByRole("table", { name: /alert matches/i })).toBeNull()
  })

  it("shows matching markets as soon as a rule is saved and persists it", async () => {
    const store = controlledStorage()
    await renderAlerts(store.storage)

    setCondition("Growth", "0")
    setCondition("Attainment", "95")
    await save()

    expect(matchedMarkets()).toEqual([
      "Germany",
      "United Kingdom",
      "Italy",
      "Spain",
    ])
    expect(screen.getByRole("status").textContent).toContain(
      "growth vs prior year is below 0% or forecast attainment is below 95%"
    )

    await store.settle(0, "succeed")
    expect(store.persisted()).toEqual({
      growthBelowPct: 0,
      attainmentBelowPct: 95,
    })
    expect(screen.getByRole("status").textContent).not.toContain("Saving")
  })

  it("summarizes matches as a count and market names without the table", async () => {
    const store = controlledStorage({
      growthBelowPct: 0,
      attainmentBelowPct: 95,
    })
    await renderAlerts(store.storage, "summary")

    const summary = screen.getByRole("region", {
      name: /4 markets match in May 2026/,
    })
    expect(
      within(summary)
        .getAllByRole("link")
        .map((link) => link.textContent)
    ).toEqual(["Germany", "United Kingdom", "Italy", "Spain"])
    expect(screen.queryByRole("table")).toBeNull()
  })

  it("restores the previous saved rule and reports the error when a save fails", async () => {
    const store = controlledStorage({
      growthBelowPct: 0,
      attainmentBelowPct: null,
    })
    await renderAlerts(store.storage)
    expect(matchedMarkets()).toEqual(["Germany", "Spain"])

    setCondition("Growth", undefined)
    setCondition("Attainment", "95")
    await save()
    expect(matchedMarkets()).toEqual(["Germany", "United Kingdom", "Italy"])

    await store.settle(
      0,
      new DOMException("The quota has been exceeded.", "QuotaExceededError")
    )

    const alert = screen.getByRole("alert")
    expect(alert.textContent).toContain("Couldn’t save your alert rule")
    expect(alert.textContent).toContain("previous saved rule has been restored")
    expect(alert.textContent).toContain("The quota has been exceeded.")
    expect(matchedMarkets()).toEqual(["Germany", "Spain"])
    expect(screen.getByRole("status").textContent).toContain(
      "growth vs prior year is below 0%."
    )
    expect(store.persisted()).toEqual({
      growthBelowPct: 0,
      attainmentBelowPct: null,
    })
    expect(conditionInputs()).toEqual({ growth: "0", attainment: undefined })
  })

  it.each([
    {
      outcomes: [new Error("Storage is blocked."), "succeed"] as const,
      expected: { growthBelowPct: null, attainmentBelowPct: 95 },
      markets: ["Germany", "United Kingdom", "Italy"],
    },
    {
      outcomes: ["succeed", new Error("Storage is blocked.")] as const,
      expected: { growthBelowPct: 0, attainmentBelowPct: null },
      markets: ["Germany", "Spain"],
    },
  ])(
    "writes overlapping saves in order and ends with the displayed rule persisted ($outcomes)",
    async ({ outcomes, expected, markets }) => {
      const store = controlledStorage()
      await renderAlerts(store.storage)

      setCondition("Growth", "0")
      await save()
      setCondition("Growth", undefined)
      setCondition("Attainment", "95")
      await save()

      expect(store.writes.map((write) => write.rule)).toEqual([
        { growthBelowPct: 0, attainmentBelowPct: null },
      ])
      expect(matchedMarkets()).toEqual(["Germany", "United Kingdom", "Italy"])

      await store.settle(0, outcomes[0])
      expect(store.writes).toHaveLength(2)
      if (outcomes[0] !== "succeed") {
        expect(screen.getByRole("alert").textContent).toContain(
          "Your newer rule is still being saved."
        )
        expect(matchedMarkets()).toEqual(["Germany", "United Kingdom", "Italy"])
      }
      await store.settle(1, outcomes[1])

      expect(store.persisted()).toEqual(expected)
      expect(matchedMarkets()).toEqual(markets)
      expect(screen.getByRole("status").textContent).not.toContain("Saving")
    }
  )
})

/** The threshold each enabled condition shows in the form; `undefined` when off. */
function conditionInputs() {
  const read = (kpi: "Growth" | "Attainment") => {
    const input = screen.getByRole("textbox", { name: `${kpi} threshold (%)` })
    return input.hasAttribute("disabled")
      ? undefined
      : (input as HTMLInputElement).value
  }
  return { growth: read("Growth"), attainment: read("Attainment") }
}

function matchedMarkets() {
  const table = screen.getByRole("table", { name: /alert matches/i })
  return within(table)
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent)
}
