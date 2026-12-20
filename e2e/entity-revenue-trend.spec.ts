import { expect, test } from "@playwright/test"
import { collectBrowserErrors } from "./browser-errors"

test("changing the month marks it on the full entity trend and updates its measures", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)
  await page.goto("/?region=eu&market=de")

  const trend = page.getByRole("region", { name: "Germany revenue trend" })
  const chart = trend.getByRole("figure", { name: "Germany revenue trend" })
  await expect(chart.locator(".selected-month-label")).toHaveText(
    "Selected: May 26 ▼"
  )
  await expect(
    trend.getByRole("region", { name: "Selected point: May 2026" })
  ).toContainText("USD 1,676,586")

  await page.getByRole("combobox", { name: "Month" }).click()
  await page.getByRole("option", { name: "March 2026" }).click()
  await expect(page).toHaveURL(/\?region=eu&market=de&month=2026-03$/)

  await expect(chart.locator(".selected-month-label")).toHaveText(
    "Selected: Mar 26 ▼"
  )
  await expect(chart.locator(".selected-month-point")).toHaveCount(1)
  await expect(chart).toHaveAttribute(
    "aria-description",
    /March 2026 is marked/
  )
  const selected = trend.getByRole("region", {
    name: "Selected point: March 2026",
  })
  await expect(selected).toContainText("USD 1,211,930")
  await expect(selected).toContainText("USD 1,314,025")
  await expect(selected).toContainText("-7.77% vs forecast")
  await expect(selected).toContainText("USD 1,757,641")
  await expect(selected).toContainText("-31.0% YoY")

  // The rest of the history stays on the trend and in its tabular equivalent.
  await expect(chart.locator(".recharts-xAxis-tick-labels")).toContainText(
    "May 26"
  )
  await trend.getByRole("button", { name: "Show monthly data table" }).click()
  const history = trend.getByRole("region", { name: "Monthly history" })
  await expect(history.getByRole("row")).toHaveCount(25)
  await expect(
    history.getByRole("rowheader", { name: "March 2026 (selected)" })
  ).toBeVisible()
  await expect(history.locator('[aria-current="date"]')).toHaveText(
    "March 2026 (selected)"
  )
  await page.waitForLoadState("networkidle")
  expect(errors).toEqual([])
})

test("selects a month from the trend's data table with the keyboard", async ({
  page,
}) => {
  await page.goto("/?region=eu&market=de&month=2026-03")
  const trend = page.getByRole("region", { name: "Germany revenue trend" })

  const toggle = trend.getByRole("button", { name: "Show monthly data table" })
  await toggle.focus()
  await page.keyboard.press("Enter")
  const history = trend.getByRole("region", { name: "Monthly history" })
  const april = history.getByRole("link", { name: "April 2026" })
  await april.focus()
  await expect(april).toHaveCSS("box-shadow", /rgb/)
  await page.keyboard.press("Enter")

  await expect(page).toHaveURL(/\?region=eu&market=de&month=2026-04$/)
  await expect(
    trend.getByRole("figure").locator(".selected-month-label")
  ).toHaveText("Selected: Apr 26 ▼")
  await expect(
    trend.getByRole("region", { name: "Selected point: April 2026" })
  ).toContainText("USD 1,657,974")
  await expect(
    page.getByRole("region", { name: "Revenue", exact: true })
  ).toContainText("USD 1,657,974")
})

test("selecting a point on the trend chart selects its month", async ({
  page,
}) => {
  await page.goto("/?region=eu&market=de")
  const chart = page
    .getByRole("region", { name: "Germany revenue trend" })
    .getByRole("figure")
  const surface = chart.locator("svg.recharts-surface")
  await surface.scrollIntoViewIfNeeded()
  const box = await surface.boundingBox()
  if (!box) throw new Error("The trend chart is not rendered")

  const x = box.x + box.width * 0.3
  const y = box.y + box.height / 2
  // Recharts activates the point under the pointer on hover, before the click.
  await page.mouse.move(x, y)
  await expect(chart.locator(".recharts-tooltip-wrapper")).toBeVisible()
  await page.mouse.click(x, y)

  await expect(page).toHaveURL(/\?region=eu&market=de&month=\d{4}-\d{2}$/)
  const month = new URL(page.url()).searchParams.get("month")
  expect(month).not.toBe("2026-05")
  await expect(chart.locator(".selected-month-label")).toHaveText(
    /^▼ Selected: \w+ \d{2}$/
  )
})
