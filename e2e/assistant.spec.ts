import { readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"
import { collectBrowserErrors } from "./browser-errors"

const fixtures = JSON.parse(
  readFileSync(
    new URL("../src/features/assistant/fixtures.json", import.meta.url),
    "utf8"
  )
) as { fixtures: Array<{ id: string; answer: { text: string } }> }

const germanyAnswer = fixtures.fixtures.find(
  (fixture) => fixture.id === "germany-dip"
)!.answer.text

test("streams an example answer on the assistant surface and announces completion", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)
  page.on("requestfailed", (request) =>
    errors.push(`${request.url()} ${request.failure()?.errorText}`)
  )
  await page.goto("/")

  const assistant = page.getByRole("complementary", { name: "Demo assistant" })
  await expect(assistant).toContainText("not a live model")
  await assistant
    .getByRole("button", { name: "Why did Germany dip in March?" })
    .click()

  const answer = assistant.getByRole("article", { name: "Assistant answer" })
  const text = answer.getByTestId("answer-text")
  // Partial text renders while metadata is still pending.
  await expect(text).toContainText("Germany's revenue")
  await expect(answer).toHaveAttribute("aria-busy", "true")
  await expect(answer).not.toContainText("Confidence")

  await expect(answer).toContainText("Confidence: High")
  await expect(answer).toHaveAttribute("aria-busy", "false")
  expect(await text.textContent()).toBe(germanyAnswer)
  await expect(answer).toContainText("Germany, Mar 2026 (largest dip)")
  await expect(assistant.getByRole("status")).toHaveText(
    "Answer complete. High confidence, 5 citations."
  )

  // Interpretation stays outside the authoritative dashboard content.
  await expect(page.getByRole("main")).not.toContainText(germanyAnswer)
  expect(errors).toEqual([])
})

test("shows a waiting state as soon as a typed question is asked", async ({
  page,
}) => {
  await page.route("/api/chat", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500))
    await route.continue()
  })
  await page.goto("/")

  const assistant = page.getByRole("complementary", { name: "Demo assistant" })
  await assistant
    .getByLabel("Ask the demo assistant")
    .fill("Which markets are at risk?")
  await assistant.getByRole("button", { name: "Ask" }).click()

  await expect(assistant).toContainText("Waiting for the demo assistant")
  await expect(assistant.getByRole("status")).toHaveText(
    "The demo assistant is answering."
  )
  await expect(assistant).toContainText("Confidence: High")
})

test("the production server flushes the first SSE token before terminal metadata", async ({
  baseURL,
}) => {
  const response = await fetch(`${baseURL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: "Give me a full summary" }),
  })
  expect(response.headers.get("content-type")).toMatch(/^text\/event-stream/)

  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const started = Date.now()
  const first = await reader.read()
  const firstChunkAt = Date.now() - started
  const firstText = decoder.decode(first.value, { stream: true })
  expect(firstText).toContain('"type":"token"')
  expect(firstText).not.toContain('"type":"done"')

  let rest = ""
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    rest += decoder.decode(value, { stream: true })
  }
  const doneAt = Date.now() - started
  expect(rest).toContain('"type":"done"')
  // A buffered response would deliver everything at once.
  expect(doneAt - firstChunkAt).toBeGreaterThan(1000)
})
