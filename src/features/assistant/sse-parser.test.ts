import { describe, expect, it } from "vitest"
import { ChatStreamError, createSseParser } from "./sse-parser"
import type { ChatEvent } from "./chat-contract"

const encoder = new TextEncoder()

const stream =
  'data: {"type":"token","value":"Größe "}\n\n' +
  'data: {"type":"token","value":"zählt.\\n"}\n\n' +
  'data: {"type":"done","kind":"normal","citations":[{"marketId":"de","period":"2026-03"}],"confidence":"high"}\n\n'

const expected: Array<ChatEvent> = [
  { type: "token", value: "Größe " },
  { type: "token", value: "zählt.\n" },
  {
    type: "done",
    kind: "normal",
    citations: [{ marketId: "de", period: "2026-03" }],
    confidence: "high",
  },
]

function parseInChunks(bytes: Uint8Array, size: number): Array<ChatEvent> {
  const parser = createSseParser()
  const events: Array<ChatEvent> = []
  for (let i = 0; i < bytes.length; i += size) {
    events.push(...parser.push(bytes.subarray(i, i + size)))
  }
  events.push(...parser.end())
  return events
}

describe("createSseParser", () => {
  it.each([1, 2, 3, 7, 64, 4096])(
    "yields the same events when split every %i bytes, including inside multi-byte characters",
    (size) => {
      expect(parseInChunks(encoder.encode(stream), size)).toEqual(expected)
    }
  )

  it("emits a frame only once its terminating blank line arrives", () => {
    const parser = createSseParser()
    expect(
      parser.push(encoder.encode('data: {"type":"token","value":"a "}\n'))
    ).toEqual([])
    expect(parser.push(encoder.encode("\n"))).toEqual([
      { type: "token", value: "a " },
    ])
  })

  it("accepts CRLF line endings split across chunks and ignores comments", () => {
    const parser = createSseParser()
    const events = [
      ...parser.push(encoder.encode(': keep-alive\r\n\r\ndata: {"type":"to')),
      ...parser.push(encoder.encode('ken","value":"x"}\r\n\r')),
      ...parser.push(encoder.encode("\n")),
      ...parser.end(),
    ]
    expect(events).toEqual([{ type: "token", value: "x" }])
  })

  it("rejects malformed JSON and events outside the contract", () => {
    expect(() =>
      createSseParser().push(encoder.encode("data: {nope\n\n"))
    ).toThrow(ChatStreamError)
    expect(() =>
      createSseParser().push(
        encoder.encode('data: {"type":"done","kind":"normal"}\n\n')
      )
    ).toThrow(ChatStreamError)
  })

  it("rejects a stream that ends mid-frame", () => {
    const parser = createSseParser()
    parser.push(encoder.encode('data: {"type":"token","va'))
    expect(() => parser.end()).toThrow(ChatStreamError)
  })
})
