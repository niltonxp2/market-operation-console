import { chatEventSchema } from "./chat-contract"
import type { ChatEvent } from "./chat-contract"

export class ChatStreamError extends Error {
  override name = "ChatStreamError"
}

/**
 * Incremental parser for the chat SSE stream. Bytes may arrive split anywhere,
 * including inside a frame or a multi-byte character; each complete frame is
 * validated against the contract as soon as its terminating blank line arrives.
 */
export function createSseParser() {
  const decoder = new TextDecoder()
  let buffer = ""

  function parseFrame(frame: string): ChatEvent | undefined {
    const data: Array<string> = []
    for (const line of frame.split("\n")) {
      if (line === "data" || line.startsWith("data:")) {
        const value = line.slice(5)
        data.push(value.startsWith(" ") ? value.slice(1) : value)
      }
      // Comments (":") and other SSE fields are not part of the contract.
    }
    if (data.length === 0) return undefined

    let json: unknown
    try {
      json = JSON.parse(data.join("\n"))
    } catch {
      throw new ChatStreamError("The assistant sent a malformed frame.")
    }
    const event = chatEventSchema.safeParse(json)
    if (!event.success) {
      throw new ChatStreamError("The assistant sent an unexpected event.")
    }
    return event.data
  }

  function drain(): Array<ChatEvent> {
    // Hold a trailing "\r" back: it may be the first half of a split "\r\n".
    const held = buffer.endsWith("\r") ? "\r" : ""
    const text = (held ? buffer.slice(0, -1) : buffer).replace(/\r\n?/g, "\n")
    const frames = text.split("\n\n")
    buffer = frames.pop()! + held
    return frames.flatMap((frame) => parseFrame(frame) ?? [])
  }

  return {
    /** Feeds a chunk and returns the events completed by it. */
    push(chunk: Uint8Array): Array<ChatEvent> {
      buffer += decoder.decode(chunk, { stream: true })
      return drain()
    },
    /** Flushes at end of stream; a partial trailing frame is an error. */
    end(): Array<ChatEvent> {
      buffer += decoder.decode()
      const events = drain()
      if (buffer.trim() !== "") {
        throw new ChatStreamError("The answer stream ended mid-frame.")
      }
      return events
    },
  }
}
