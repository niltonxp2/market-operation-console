// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import {
  flushTelemetry,
  setTelemetrySink,
  startClientTelemetry,
} from "./reporter"
import type { TelemetryEvent } from "./reporter"

const FORM_INPUT = "alert threshold 12.5 for Spain"

afterEach(() => {
  flushTelemetry()
  setTelemetrySink(null)
})

describe("client telemetry", () => {
  it("reports uncaught errors and rejections by name and location only", () => {
    const events: Array<TelemetryEvent> = []
    setTelemetrySink((batch) => events.push(...batch))
    const stop = startClientTelemetry()

    window.dispatchEvent(
      new ErrorEvent("error", {
        error: new TypeError(`Bad input: ${FORM_INPUT}`),
        message: `Bad input: ${FORM_INPUT}`,
      })
    )
    const rejection = new Event("unhandledrejection")
    Object.assign(rejection, { reason: new RangeError(FORM_INPUT) })
    window.dispatchEvent(rejection)
    stop()
    flushTelemetry()

    expect(events).toMatchObject([
      { type: "uncaught-error", error: { name: "TypeError" } },
      { type: "unhandled-rejection", error: { name: "RangeError" } },
    ])
    expect(JSON.stringify(events)).not.toContain("Spain")
  })

  it("swallows a failing sink", () => {
    setTelemetrySink(() => {
      throw new Error("collector down")
    })
    const stop = startClientTelemetry()
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("x") }))
    stop()

    expect(() => flushTelemetry()).not.toThrow()
  })
})
