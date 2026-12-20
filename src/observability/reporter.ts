/**
 * Client telemetry: Core Web Vitals and runtime errors, sent through one
 * swappable sink. Events carry only metric values, error names and code
 * locations, never error messages, question or answer text, or form input,
 * because messages can embed whatever the user typed.
 */

export const TELEMETRY_ENDPOINT = "/api/telemetry"

const FLUSH_DELAY_MS = 1000
const MAX_FRAMES = 10
const MAX_FRAME_LENGTH = 300

export interface ErrorSummary {
  /** Constructor name such as `TypeError`; never the message. */
  name: string
  /** Stack frames with code locations only. */
  frames: Array<string>
}

interface EventBase {
  /** Milliseconds since the epoch. */
  at: number
  path: string
}

export type TelemetryEventInput =
  | {
      type: "web-vital"
      name: "LCP" | "INP" | "CLS"
      value: number
      rating: "good" | "needs-improvement" | "poor"
      id: string
    }
  | {
      type: "render-error"
      /** The boundary that caught it, e.g. "Market map". */
      boundary: string
      error: ErrorSummary
      componentStack: Array<string>
    }
  | { type: "uncaught-error"; error: ErrorSummary }
  | { type: "unhandled-rejection"; error: ErrorSummary }

export type TelemetryEvent = EventBase & TelemetryEventInput

/** Receives batches of events. Replace it to send to Sentry, an OpenTelemetry collector, etc. */
export type TelemetrySink = (events: ReadonlyArray<TelemetryEvent>) => void

export const beaconSink: TelemetrySink = (events) => {
  if (typeof navigator === "undefined" || !("sendBeacon" in navigator)) return
  navigator.sendBeacon(
    TELEMETRY_ENDPOINT,
    new Blob([JSON.stringify({ events })], { type: "application/json" })
  )
}

export const consoleSink: TelemetrySink = (events) => {
  for (const event of events) console.info("[telemetry]", event)
}

const defaultSink: TelemetrySink = import.meta.env.DEV
  ? consoleSink
  : beaconSink

let sink: TelemetrySink = defaultSink
let queue: Array<TelemetryEvent> = []
let flushTimer: ReturnType<typeof setTimeout> | undefined

/** Swaps the sink; `null` restores the default. */
export function setTelemetrySink(next: TelemetrySink | null): void {
  sink = next ?? defaultSink
}

/** Queues an event. Never throws and never waits on the network. */
export function report(event: TelemetryEventInput): void {
  try {
    queue.push({
      ...event,
      at: Date.now(),
      path: typeof location === "undefined" ? "" : location.pathname,
    })
    // Late vitals (CLS, INP) arrive as the page is hidden; send them now.
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    ) {
      flushTelemetry()
    } else {
      flushTimer ??= setTimeout(flushTelemetry, FLUSH_DELAY_MS)
    }
  } catch {
    // Telemetry must never affect the page.
  }
}

/** Sends everything queued so far. */
export function flushTelemetry(): void {
  if (flushTimer !== undefined) clearTimeout(flushTimer)
  flushTimer = undefined
  if (queue.length === 0) return
  const batch = queue
  queue = []
  try {
    sink(batch)
  } catch {
    // A failing sink drops the batch rather than surfacing an error.
  }
}

function frameLines(stack: unknown, pattern: RegExp): Array<string> {
  if (typeof stack !== "string") return []
  return stack
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => pattern.test(line))
    .slice(0, MAX_FRAMES)
    .map((line) => line.slice(0, MAX_FRAME_LENGTH))
}

// A stack frame ends in a code location (`file:line:col`); the message line does not.
const CODE_FRAME = /:\d+:\d+\)?$/

export function summarizeError(error: unknown): ErrorSummary {
  if (!(error instanceof Error)) {
    return { name: error === null ? "null" : typeof error, frames: [] }
  }
  return {
    name: error.name.slice(0, 100),
    frames: frameLines(error.stack, CODE_FRAME),
  }
}

export function reportRenderError(
  boundary: string,
  error: unknown,
  componentStack: string | null | undefined
): void {
  report({
    type: "render-error",
    boundary,
    error: summarizeError(error),
    // Component stacks list component names and locations, never props.
    componentStack: frameLines(componentStack, /^at\s/),
  })
}

let stopTelemetry: (() => void) | undefined
let vitalsStarted = false

function startVitals() {
  if (vitalsStarted) return
  vitalsStarted = true
  // Loaded lazily so vitals never delay the first render.
  import("web-vitals")
    .then(({ onCLS, onINP, onLCP }) => {
      for (const subscribe of [onCLS, onINP, onLCP]) {
        subscribe(({ name, value, rating, id }) =>
          report({
            type: "web-vital",
            name,
            value,
            rating,
            id,
          })
        )
      }
    })
    .catch(() => {
      // Vitals are optional; errors are still reported.
    })
}

/**
 * Starts reporting vitals and uncaught errors in the browser. Idempotent;
 * returns a function that removes the error listeners.
 */
export function startClientTelemetry(): () => void {
  if (stopTelemetry) return stopTelemetry

  const onError = (event: ErrorEvent) => {
    report({ type: "uncaught-error", error: summarizeError(event.error) })
  }
  const onRejection = (event: PromiseRejectionEvent) => {
    report({ type: "unhandled-rejection", error: summarizeError(event.reason) })
  }
  const onHidden = () => {
    if (document.visibilityState === "hidden") flushTelemetry()
  }
  window.addEventListener("error", onError)
  window.addEventListener("unhandledrejection", onRejection)
  document.addEventListener("visibilitychange", onHidden)
  startVitals()

  stopTelemetry = () => {
    window.removeEventListener("error", onError)
    window.removeEventListener("unhandledrejection", onRejection)
    document.removeEventListener("visibilitychange", onHidden)
    stopTelemetry = undefined
  }
  return stopTelemetry
}
