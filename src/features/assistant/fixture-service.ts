import { z } from "zod"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import correctedFixtures from "./fixtures.json"
import {
  answerKindSchema,
  citationSchema,
  confidenceSchema,
  encodeChatEvent,
  periodSchema,
} from "./chat-contract"
import { questionPeriods } from "./question-periods"
import type { ChatEvent } from "./chat-contract"

const fixtureSchema = z.object({
  id: z.string().min(1),
  keywords: z.array(z.string().min(1)).optional(),
  /** The months the answer describes; absent when it is not tied to a month. */
  periods: z.array(periodSchema).optional(),
  kind: answerKindSchema,
  answer: z.object({
    text: z.string(),
    citations: z.array(citationSchema),
    confidence: confidenceSchema,
  }),
  error: z.string().optional(),
})

const fixturesSchema = z.object({
  default: fixtureSchema,
  /** Declines questions about months outside the dataset horizon. */
  outOfHorizon: fixtureSchema,
  /** Declines questions about horizon months the matched answer does not describe. */
  unsupportedPeriod: fixtureSchema,
  fixtures: z.array(fixtureSchema),
})

export type Fixture = z.infer<typeof fixtureSchema>
export type Fixtures = z.infer<typeof fixturesSchema>

let corrected: Fixtures | undefined

export function loadFixtures(): Fixtures {
  corrected ??= fixturesSchema.parse(correctedFixtures)
  return corrected
}

function matchesKeyword(fixture: Fixture, question: string): boolean {
  return (fixture.keywords ?? []).some((keyword) =>
    question.includes(keyword.toLowerCase())
  )
}

/**
 * Keywords match as case-insensitive substrings; first match wins, else the
 * default. A question naming a month outside `horizon`, or a horizon month
 * the matched answer does not describe, is declined instead of answered
 * with figures for another month.
 */
export function pickFixture(
  question: string,
  fixtures: Fixtures = loadFixtures(),
  horizon: ReadonlyArray<string> = starterData.meta.periods
): Fixture {
  const q = question.toLowerCase()
  const matched = fixtures.fixtures.find((fixture) =>
    matchesKeyword(fixture, q)
  )
  if (matched?.kind === "error") return matched

  const covered = new Set(horizon)
  const mentions = questionPeriods(q, horizon.at(-1)!).map((periods) =>
    periods.filter((period) => covered.has(period))
  )
  if (
    matchesKeyword(fixtures.outOfHorizon, q) ||
    mentions.some((periods) => periods.length === 0)
  ) {
    return fixtures.outOfHorizon
  }
  if (!matched) return fixtures.default

  const { periods: described } = matched
  if (
    described &&
    mentions.some((periods) => !periods.some((p) => described.includes(p)))
  ) {
    return fixtures.unsupportedPeriod
  }
  return matched
}

/** Whitespace-delimited tokens; concatenating them reproduces `text` exactly. */
export function tokenize(text: string): Array<string> {
  return text.match(/\s*\S+\s*/g) ?? []
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    signal.addEventListener("abort", onAbort, { once: true })
  })
}

export async function* fixtureEvents(
  fixture: Fixture,
  signal: AbortSignal,
  tokenDelayMs: number
): AsyncGenerator<ChatEvent> {
  if (fixture.kind === "error") {
    yield { type: "error", message: fixture.error ?? "Something went wrong." }
    return
  }
  for (const value of tokenize(fixture.answer.text)) {
    if (signal.aborted) return
    yield { type: "token", value }
    await sleep(tokenDelayMs, signal)
  }
  if (signal.aborted) return
  yield {
    type: "done",
    kind: fixture.kind,
    citations: fixture.answer.citations,
    confidence: fixture.answer.confidence,
  }
}

interface ChatStreamOptions {
  /** Aborts when the client disconnects. */
  signal?: AbortSignal
  tokenDelayMs?: number
  fixtures?: Fixtures
}

/**
 * Streams a fixture answer as SSE frames. Generation stops as soon as the
 * request is aborted or the consumer cancels the body, whichever comes first.
 */
export function createChatStream(
  question: string,
  { signal, tokenDelayMs = 35, fixtures }: ChatStreamOptions = {}
): ReadableStream<Uint8Array> {
  const stop = new AbortController()
  const onDisconnect = () => stop.abort()
  signal?.addEventListener("abort", onDisconnect, { once: true })
  if (signal?.aborted) stop.abort()

  const events = fixtureEvents(
    pickFixture(question, fixtures),
    stop.signal,
    tokenDelayMs
  )
  const encoder = new TextEncoder()
  let cancelled = false
  const finish = () => {
    signal?.removeEventListener("abort", onDisconnect)
    stop.abort()
  }

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = await events.next()
      if (cancelled) return
      if (next.done || stop.signal.aborted) {
        finish()
        controller.close()
        return
      }
      controller.enqueue(encoder.encode(encodeChatEvent(next.value)))
    },
    cancel() {
      cancelled = true
      finish()
    },
  })
}
