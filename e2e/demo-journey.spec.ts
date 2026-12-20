import { expect, test } from "@playwright/test"
import { collectBrowserErrors } from "./browser-errors"
import type { Locator, Page } from "@playwright/test"

/** Moves focus forward with Tab only, failing if the target is unreachable. */
async function tabTo(page: Page, target: Locator, maxPresses = 250) {
  for (let presses = 0; presses < maxPresses; presses++) {
    if (await target.evaluate((element) => element === document.activeElement))
      return
    await page.keyboard.press("Tab")
  }
  throw new Error(`Not reachable within ${maxPresses} Tab presses: ${target}`)
}

// The documented demo journey (README "Demo journey"), driven by keyboard alone
// against the production server and its real /api/chat fixture endpoint. Every
// assertion reads roles, names and text, never color.
test("demo journey: map → market → month → assistant → citation → Back/Forward", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)
  page.on("requestfailed", (request) =>
    errors.push(`${request.url()} ${request.failure()?.errorText}`)
  )
  await page.goto("/")
  await page.waitForLoadState("networkidle")
  await expect(
    page.getByRole("heading", { name: "Executive overview: Portfolio" })
  ).toBeVisible()

  // 1. Drill into Germany through the map's keyboard equivalent.
  const map = page.getByRole("region", { name: "Market map" })
  const disclosure = map.getByRole("button", {
    name: "Show market data table",
  })
  await tabTo(page, disclosure)
  await page.keyboard.press("Enter")
  const germanyRow = map
    .getByRole("table", { name: /^Markets on the map/ })
    .getByRole("row", { name: /Germany/ })
  await expect(germanyRow).toContainText("USD 1,676,586")
  const germanyLink = germanyRow.getByRole("link", { name: "Germany" })
  await tabTo(page, germanyLink)
  await expect(germanyLink).toHaveCSS("box-shadow", /rgb/)
  await page.keyboard.press("Enter")

  await expect(page).toHaveURL(/\/\?region=eu&market=de$/)
  await expect(
    page.getByRole("heading", { name: "Executive overview: Germany" })
  ).toBeVisible()
  const revenue = page.getByRole("region", { name: "Revenue", exact: true })
  await expect(revenue).toContainText("USD 1,676,586")
  // Source status is a text label, not only a color.
  await expect(page.getByRole("main")).toContainText("Off track")

  // 2. Change the month to April 2026 with the month picker.
  const month = page.getByRole("combobox", { name: "Month" })
  await tabTo(page, month)
  await page.keyboard.press("Enter")
  await expect(
    page.getByRole("option", { name: "May 2026 (latest)" })
  ).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("option", { name: "April 2026" })).toBeFocused()
  await page.keyboard.press("Enter")

  await expect(page).toHaveURL(/\/\?region=eu&market=de&month=2026-04$/)
  await expect(page.getByText("Selected month: April 2026")).toBeVisible()
  await expect(revenue).toContainText("USD 1,657,974")

  // 3. Ask a supported question by typing it.
  const assistant = page.getByRole("complementary", { name: "Demo assistant" })
  const input = assistant.getByLabel("Ask the demo assistant")
  await tabTo(page, input)
  await page.keyboard.type("Why did Germany dip in March?")
  await page.keyboard.press("Enter")

  const answer = assistant.getByRole("article", { name: "Assistant answer" })
  await expect(answer).toContainText("Confidence: High", { timeout: 15_000 })
  await expect(assistant.getByRole("status")).toHaveText(
    "Answer complete. High confidence, 5 citations."
  )
  await expect(answer).toContainText("Germany's revenue fell")

  // 4. Open a citation and verify its figures against the dataset.
  const citation = answer.getByRole("button", {
    name: "Germany, Mar 2026 (largest dip): preview source data",
  })
  await tabTo(page, citation)
  await page.keyboard.press("Enter")

  const preview = page.getByRole("dialog", { name: "Germany, March 2026" })
  await expect(
    preview.getByRole("heading", { name: "Germany, March 2026" })
  ).toBeFocused()
  await expect(preview).toContainText("Reported source data")
  const figures = preview.getByRole("region", { name: "Cited figures" })
  await expect(figures).toContainText("USD 1,211,930")
  await expect(figures).toContainText("-31.0% YoY")
  // Previewing never changes the dashboard.
  await expect(page).toHaveURL(/\/\?region=eu&market=de&month=2026-04$/)

  const openInDashboard = preview.getByRole("link", {
    name: "Open Germany, March 2026 in the dashboard",
  })
  await tabTo(page, openInDashboard)
  await page.keyboard.press("Enter")
  await expect(preview).toBeHidden()
  await expect(citation).toBeFocused()

  // 5. The cited month is now the dashboard's URL state and figures.
  await expect(page).toHaveURL(/\/\?month=2026-03&region=eu&market=de$/)
  await expect(page.getByText("Selected month: March 2026")).toBeVisible()
  await expect(revenue).toContainText("USD 1,211,930")

  // 6. Back and Forward step through dashboard state; the answer survives.
  await page.goBack()
  await expect(page).toHaveURL(/\/\?region=eu&market=de&month=2026-04$/)
  await expect(revenue).toContainText("USD 1,657,974")
  await expect(answer).toContainText("Confidence: High")

  await page.goBack()
  await expect(page).toHaveURL(/\/\?region=eu&market=de$/)
  await expect(revenue).toContainText("USD 1,676,586")

  await page.goForward()
  await page.goForward()
  await expect(page).toHaveURL(/\/\?month=2026-03&region=eu&market=de$/)
  await expect(revenue).toContainText("USD 1,211,930")
  await expect(answer).toContainText("Germany's revenue fell")

  await page.waitForLoadState("networkidle")
  expect(errors).toEqual([])
})
