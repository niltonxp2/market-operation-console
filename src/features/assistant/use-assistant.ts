import { useEffect, useRef, useState } from "react"
import { ChatStreamError } from "./sse-parser"
import { streamChat } from "./stream-chat"
import type { DoneEvent } from "./chat-contract"

interface TurnBase {
  id: number
  question: string
}

export type AssistantTurn = TurnBase &
  (
    | { status: "waiting" }
    | { status: "streaming"; text: string }
    | { status: "complete"; text: string; answer: DoneEvent }
    | { status: "stopped"; text: string }
    | { status: "failed"; text: string; message: string }
  )

export function isTurnInProgress(turn: AssistantTurn | undefined): boolean {
  return turn?.status === "waiting" || turn?.status === "streaming"
}

const ERROR_ANSWER_MESSAGE = "The assistant could not produce an answer."

/** Conversation state for the demo assistant; one answer streams at a time. */
export function useAssistant(fetchImpl?: typeof fetch) {
  const [turns, setTurns] = useState<Array<AssistantTurn>>([])
  const controllerRef = useRef<AbortController | null>(null)
  const textRef = useRef("")

  useEffect(() => () => controllerRef.current?.abort(), [])

  const last = turns.at(-1)
  const busy = isTurnInProgress(last)

  async function run(id: number, question: string) {
    const controller = new AbortController()
    controllerRef.current = controller
    textRef.current = ""
    const replace = (turn: AssistantTurn) =>
      setTurns((current) => current.map((t) => (t.id === id ? turn : t)))

    let text = ""
    try {
      for await (const event of streamChat(question, {
        signal: controller.signal,
        fetch: fetchImpl,
      })) {
        // Stopping already recorded the partial answer; ignore late events.
        if (controller.signal.aborted) return
        if (event.type === "token") {
          text += event.value
          textRef.current = text
          replace({ id, question, status: "streaming", text })
        } else if (event.type === "error") {
          replace({
            id,
            question,
            status: "failed",
            text,
            message: event.message,
          })
        } else if (event.kind === "error") {
          replace({
            id,
            question,
            status: "failed",
            text,
            message: ERROR_ANSWER_MESSAGE,
          })
        } else {
          replace({ id, question, status: "complete", text, answer: event })
        }
      }
    } catch (error) {
      if (controller.signal.aborted) return
      const message =
        error instanceof ChatStreamError
          ? error.message
          : "The assistant could not be reached."
      replace({ id, question, status: "failed", text, message })
    }
  }

  function ask(rawQuestion: string) {
    const question = rawQuestion.trim()
    if (question === "" || busy) return Promise.resolve()
    const id = turns.length
    setTurns((current) => [...current, { id, question, status: "waiting" }])
    return run(id, question)
  }

  /** Aborts the streaming answer, keeping the text received so far as partial. */
  function stop() {
    if (!last || !busy) return
    controllerRef.current?.abort()
    const { id, question } = last
    const text = textRef.current
    setTurns((current) =>
      current.map((t) =>
        t.id === id ? { id, question, status: "stopped", text } : t
      )
    )
  }

  /** Asks the latest question again after a failure, replacing the failed answer. */
  function retry() {
    if (last?.status !== "failed") return Promise.resolve()
    const { id, question } = last
    setTurns((current) =>
      current.map((t) =>
        t.id === id ? { id, question, status: "waiting" } : t
      )
    )
    return run(id, question)
  }

  return { turns, busy, ask, stop, retry }
}
