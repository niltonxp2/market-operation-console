import { describe, expect, it } from "vitest"
import { handleChatRequest } from "./chat-handler"
import {
  createChatStream,
  loadFixtures,
  pickFixture,
  tokenize,
} from "./fixture-service"
import { createSseParser } from "./sse-parser"
import { streamChat } from "./stream-chat"
import type { ChatEvent } from "./chat-contract"

async function readEvents(
  body: ReadableStream<Uint8Array>
): Promise<Array<ChatEvent>> {
  const parser = createSseParser()
  const events: Array<ChatEvent> = []
  for await (const chunk of body) events.push(...parser.push(chunk))
  events.push(...parser.end())
  return events
}

describe("fixture chat stream", () => {
  it("streams tokens that reconstruct the fixture text exactly, then the terminal metadata", async () => {
    const fixture = pickFixture("Why did Germany dip?")
    const events = await readEvents(
      createChatStream("Why did Germany dip?", { tokenDelayMs: 0 })
    )

    const tokens = events.filter((event) => event.type === "token")
    expect(tokens.length).toBeGreaterThan(1)
    expect(tokens.map((event) => event.value).join("")).toBe(
      fixture.answer.text
    )
    expect(events.at(-1)).toEqual({
      type: "done",
      kind: "normal",
      citations: fixture.answer.citations,
      confidence: "high",
    })
  })

  it("preserves leading, repeated and trailing whitespace in tokens", () => {
    const text = "  Two  spaces\nand a newline. "
    expect(tokenize(text).join("")).toBe(text)
  })

  it("emits only an error event for the error fixture", async () => {
    const events = await readEvents(
      createChatStream("force error", { tokenDelayMs: 0 })
    )
    expect(events).toEqual([
      {
        type: "error",
        message: loadFixtures().fixtures.find((f) => f.id === "error")!.error,
      },
    ])
  })

  it("stops generating when the client disconnects", async () => {
    const disconnect = new AbortController()
    const reader = createChatStream("summary", {
      signal: disconnect.signal,
      tokenDelayMs: 5,
    }).getReader()

    await reader.read()
    disconnect.abort()
    const rest: Array<Uint8Array> = []
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      rest.push(value)
    }
    // At most the token already in flight; never the rest of the answer.
    expect(rest.length).toBeLessThanOrEqual(1)
  })
})

describe("POST /api/chat", () => {
  function post(body: string) {
    return handleChatRequest(
      new Request("http://localhost/api/chat", { method: "POST", body }),
      { tokenDelayMs: 0 }
    )
  }

  it("rejects a missing or blank question without streaming", async () => {
    for (const body of ["not json", "{}", '{"question":"   "}']) {
      const response = await post(body)
      expect(response.status).toBe(400)
      expect(response.headers.get("content-type")).toContain("application/json")
    }
  })

  it("serves an uncached event stream", async () => {
    const response = await post('{"question":"Which markets are at risk?"}')
    expect(response.headers.get("content-type")).toMatch(/^text\/event-stream/)
    expect(response.headers.get("cache-control")).toContain("no-cache")
    await response.body!.cancel()
  })
})

describe("streamChat", () => {
  function respondWith(frames: string) {
    const fetchStub: typeof fetch = () =>
      Promise.resolve(
        new Response(frames, {
          headers: { "Content-Type": "text/event-stream" },
        })
      )
    return fetchStub
  }

  async function collect(frames: string) {
    const events: Array<ChatEvent> = []
    for await (const event of streamChat("q", { fetch: respondWith(frames) })) {
      events.push(event)
    }
    return events
  }

  it("fails when the stream ends before terminal metadata", async () => {
    await expect(
      collect('data: {"type":"token","value":"Partial "}\n\n')
    ).rejects.toThrow("ended before it was complete")
  })

  it("stops at the terminal event", async () => {
    const events = await collect(
      'data: {"type":"done","kind":"abstain","citations":[],"confidence":"low"}\n\n' +
        'data: {"type":"token","value":"late"}\n\n'
    )
    expect(events.map((event) => event.type)).toEqual(["done"])
  })
})
