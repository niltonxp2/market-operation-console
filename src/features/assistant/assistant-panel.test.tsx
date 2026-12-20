// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import starterData from "../../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "@/market-data/dataset"
import { AssistantPanel, EXAMPLE_QUESTIONS } from "./assistant-panel"

/** A fetch whose SSE body the test writes to, chunk by chunk. */
function controlledFetch() {
  const encoder = new TextEncoder()
  const streams: Array<ReadableStreamDefaultController<Uint8Array>> = []
  const fetchStub: typeof fetch = (_input, init) =>
    Promise.resolve(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            streams.push(controller)
            init?.signal?.addEventListener("abort", () =>
              controller.error(new DOMException("Aborted", "AbortError"))
            )
          },
        }),
        { headers: { "Content-Type": "text/event-stream" } }
      )
    )
  const current = () => streams.at(-1)!
  return {
    fetch: fetchStub,
    requests: () => streams.length,
    send(text: string | Uint8Array) {
      current().enqueue(typeof text === "string" ? encoder.encode(text) : text)
    },
    close() {
      current().close()
    },
  }
}

const frame = (event: object) => `data: ${JSON.stringify(event)}\n\n`
const done = (kind: string, confidence: string) =>
  frame({ type: "done", kind, citations: [], confidence })

function answer() {
  return screen.getByRole("article", { name: "Assistant answer" })
}

async function askExample(
  server: ReturnType<typeof controlledFetch>,
  props: Partial<Parameters<typeof AssistantPanel>[0]> = {}
) {
  render(<AssistantPanel fetch={server.fetch} {...props} />)
  fireEvent.click(screen.getByRole("button", { name: EXAMPLE_QUESTIONS[0] }))
  await screen.findByText("Waiting for the demo assistant…")
}

afterEach(cleanup)

describe("AssistantPanel", () => {
  it("renders tokens exactly when frames and characters are split across chunks", async () => {
    const server = controlledFetch()
    await askExample(server)

    const bytes = new TextEncoder().encode(
      frame({ type: "token", value: "Revenue in São Paulo " })
    )
    const cut = bytes.indexOf(0xc3) + 1 // inside the two-byte "ã"
    server.send(bytes.slice(0, 10))
    server.send(bytes.slice(10, cut))
    server.send(bytes.slice(cut))
    server.send(frame({ type: "token", value: " rose." }).slice(0, 7))
    expect(await screen.findByTestId("answer-text")).toHaveProperty(
      "textContent",
      "Revenue in São Paulo "
    )
    server.send(frame({ type: "token", value: " rose." }).slice(7))
    server.send(done("normal", "high"))

    await screen.findByText(/Confidence:/)
    expect(screen.getByTestId("answer-text").textContent).toBe(
      "Revenue in São Paulo  rose."
    )
    expect(answer().textContent).toContain("Confidence: High")
    expect(screen.queryByRole("note")).toBeNull()
    expect(screen.getByRole("status").textContent).toBe(
      "Answer complete. High confidence, 0 citations."
    )
  })

  it("explains a low-confidence answer in plain language", async () => {
    const server = controlledFetch()
    await askExample(server)
    server.send(frame({ type: "token", value: "Possibly Germany." }))
    server.send(done("low_confidence", "low"))

    const note = await screen.findByRole("note")
    expect(note.textContent).toContain("This answer may not be reliable.")
    expect(note.textContent).toContain("not confident")
    expect(answer().textContent).toContain("Low-confidence answer")
  })

  it("explains an abstention in plain language", async () => {
    const server = controlledFetch()
    await askExample(server)
    server.send(frame({ type: "token", value: "I can't answer that." }))
    server.send(done("abstain", "low"))

    const note = await screen.findByRole("note")
    expect(note.textContent).toContain("The assistant declined to answer.")
    expect(note.textContent).toContain("does not support a reliable answer")
  })

  it("stops generation and keeps the incomplete text marked as partial", async () => {
    const server = controlledFetch()
    await askExample(server)
    server.send(frame({ type: "token", value: "Three markets " }))
    await screen.findByTestId("answer-text")

    fireEvent.click(screen.getByRole("button", { name: "Stop" }))

    expect(screen.getByTestId("answer-text").textContent).toBe(
      "Three markets …"
    )
    expect(answer().textContent).toContain("Partial answer")
    expect(answer().textContent).not.toContain("Confidence:")
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull()
    expect(screen.getByRole("status").textContent).toBe(
      "Generation stopped. The partial answer is marked incomplete."
    )
    expect(
      screen.getByRole("button", { name: EXAMPLE_QUESTIONS[1] })
    ).toHaveProperty("disabled", false)
  })

  it("shows a terminal error persistently and recovers on retry", async () => {
    const server = controlledFetch()
    await askExample(server)
    server.send(frame({ type: "error", message: "Upstream model timed out." }))

    const failure = await screen.findByRole("group", { name: "Answer failure" })
    expect(failure.textContent).toContain("The answer failed")
    expect(failure.textContent).toContain("Upstream model timed out.")

    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    await screen.findByText("Waiting for the demo assistant…")
    expect(server.requests()).toBe(2)
    expect(screen.queryByRole("group", { name: "Answer failure" })).toBeNull()

    server.send(frame({ type: "token", value: "Recovered." }))
    server.send(done("normal", "high"))
    await screen.findByText(/Confidence:/)
    expect(screen.getByTestId("answer-text").textContent).toBe("Recovered.")
    expect(screen.getAllByRole("article")).toHaveLength(1)
  })

  it("fails clearly on premature EOF, keeping the partial text", async () => {
    const server = controlledFetch()
    await askExample(server)
    server.send(frame({ type: "token", value: "Germany and " }))
    server.close()

    const failure = await screen.findByRole("group", { name: "Answer failure" })
    expect(failure.textContent).toContain("ended before it was complete")
    expect(failure.textContent).toContain("The text above is partial")
    expect(screen.getByTestId("answer-text").textContent).toBe("Germany and …")
    expect(answer().textContent).not.toContain("Confidence:")
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy()
    expect(screen.getByRole("status").textContent).toContain(
      "The answer failed."
    )
  })

  it("does not offer source data for citations it cannot resolve", async () => {
    const server = controlledFetch()
    await askExample(server, {
      evidence: { dataset: parseDataset(starterData), locale: "en-US" },
    })
    server.send(frame({ type: "token", value: "Atlantis grew." }))
    server.send(
      frame({
        type: "done",
        kind: "normal",
        confidence: "high",
        citations: [
          { marketId: "atlantis", period: "2026-05", label: "Atlantis" },
          { marketId: "de", regionId: "apac", label: "Germany in APAC" },
        ],
      })
    )

    await screen.findByText(/Confidence:/)
    expect(answer().textContent).toContain(
      "Atlantis(No source data: Its market is not in the dataset.)"
    )
    expect(answer().textContent).toContain("Germany in APAC")
    expect(screen.queryByRole("button", { name: /preview source data/ })).toBe(
      null
    )
    expect(screen.queryByRole("link")).toBeNull()
  })
})
