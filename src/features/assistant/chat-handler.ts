import { MAX_QUESTION_LENGTH, chatRequestSchema } from "./chat-contract"
import { createChatStream } from "./fixture-service"

function badRequest(message: string): Response {
  return Response.json({ error: message }, { status: 400 })
}

/**
 * `POST /api/chat`: validates `{ question }` and streams the matching fixture
 * as SSE. The question text is never logged.
 */
export async function handleChatRequest(
  request: Request,
  options: { tokenDelayMs?: number } = {}
): Promise<Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return badRequest("Expected a JSON body.")
  }
  const parsed = chatRequestSchema.safeParse(body)
  if (!parsed.success) {
    return badRequest(
      `Expected { "question": string } with 1 to ${MAX_QUESTION_LENGTH} characters.`
    )
  }

  const stream = createChatStream(parsed.data.question, {
    signal: request.signal,
    tokenDelayMs: options.tokenDelayMs,
  })
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      // Ask reverse proxies not to buffer the stream.
      "X-Accel-Buffering": "no",
    },
  })
}
