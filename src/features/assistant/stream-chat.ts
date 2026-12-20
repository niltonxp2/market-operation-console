import { ChatStreamError, createSseParser } from "./sse-parser"
import type { ChatEvent } from "./chat-contract"

interface StreamChatOptions {
  signal?: AbortSignal
  fetch?: typeof fetch
}

async function describeFailedResponse(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
    ) {
      return body.error
    }
  } catch {
    // Fall through to the status description.
  }
  return `The assistant request failed (HTTP ${response.status}).`
}

/**
 * Posts a question to `/api/chat` and yields validated events until the
 * terminal `done` or `error` event. Throws `ChatStreamError` if the response
 * is not an event stream or ends before a terminal event.
 */
export async function* streamChat(
  question: string,
  { signal, fetch: fetchImpl = fetch }: StreamChatOptions = {}
): AsyncGenerator<ChatEvent> {
  const response = await fetchImpl("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ question }),
    signal,
  })
  if (!response.ok) {
    throw new ChatStreamError(await describeFailedResponse(response))
  }
  const contentType = response.headers.get("content-type") ?? ""
  if (!contentType.startsWith("text/event-stream") || !response.body) {
    throw new ChatStreamError("The assistant did not return an answer stream.")
  }

  const reader = response.body.getReader()
  const parser = createSseParser()
  let terminal = false
  try {
    while (!terminal) {
      const { done, value } = await reader.read()
      const events = done ? parser.end() : parser.push(value)
      for (const event of events) {
        yield event
        if (event.type !== "token") {
          terminal = true
          break
        }
      }
      if (done && !terminal) {
        throw new ChatStreamError(
          "The answer stream ended before it was complete."
        )
      }
      if (done) return
    }
    // The server closes right after the terminal event; let it, so the
    // request completes instead of being aborted.
    const { done } = await reader.read()
    if (!done) await reader.cancel()
  } finally {
    // Releases the connection when the consumer stops early, which stops
    // generation on the server. A no-op once the stream has ended.
    reader.cancel().catch(() => {})
  }
}
