// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { flushTelemetry, setTelemetrySink } from "@/observability/reporter"
import { SectionBoundary } from "./section-boundary"
import type { TelemetryEvent } from "@/observability/reporter"

const QUESTION = "Why did Germany dip in March? my-secret-draft"

let broken = true
function FlakyChart() {
  if (broken) throw new Error(`Cannot plot answer for "${QUESTION}"`)
  return <p>Trend chart</p>
}

let events: Array<TelemetryEvent> = []

beforeEach(() => {
  broken = true
  events = []
  setTelemetrySink((batch) => events.push(...batch))
  // React logs every caught render error; the boundary is the subject here.
  vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  flushTelemetry()
  setTelemetrySink(null)
  vi.restoreAllMocks()
})

function renderConsole() {
  render(
    <>
      <SectionBoundary name="Revenue trend">
        <FlakyChart />
      </SectionBoundary>
      <SectionBoundary name="Market map">
        <p>Market map card</p>
      </SectionBoundary>
    </>
  )
}

describe("SectionBoundary", () => {
  it("contains a failing card to an alert while its sibling still renders", () => {
    renderConsole()

    const alert = screen.getByRole("alert")
    expect(alert).toHaveProperty(
      "textContent",
      expect.stringContaining("Revenue trend could not be displayed")
    )
    expect(screen.getByText("Market map card")).toBeTruthy()
    expect(screen.queryByText("Trend chart")).toBeNull()
  })

  it("remounts the card on retry", () => {
    renderConsole()
    broken = false

    fireEvent.click(screen.getByRole("button", { name: "Retry Revenue trend" }))

    expect(screen.getByText("Trend chart")).toBeTruthy()
    expect(screen.queryByRole("alert")).toBeNull()
    expect(document.activeElement?.textContent).toBe("Revenue trend reloaded")
  })

  it("keeps the alert and focuses Retry when the card fails again", () => {
    renderConsole()

    fireEvent.click(screen.getByRole("button", { name: "Retry Revenue trend" }))

    expect(screen.getByRole("alert")).toBeTruthy()
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Retry Revenue trend" })
    )
  })

  it("reports the render error without the user's text", () => {
    renderConsole()
    flushTelemetry()

    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      type: "render-error",
      boundary: "Revenue trend",
      error: { name: "Error" },
    })
    if (events[0].type !== "render-error") throw new Error("unreachable")
    expect(events[0].componentStack.join("\n")).toContain("FlakyChart")
    expect(JSON.stringify(events)).not.toContain("my-secret-draft")
    expect(JSON.stringify(events)).not.toContain("Germany")
  })
})
