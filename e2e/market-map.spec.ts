import { expect, test } from "@playwright/test"
import { collectBrowserErrors } from "./browser-errors"

test("opens a market from the map's keyboard-accessible table and keeps the KPI", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)
  await page.goto("/?month=2026-03&kpi=growth")
  const map = page.getByRole("region", { name: "Market map" })
  await expect(
    map.getByRole("radio", { name: "Growth vs prior year" })
  ).toBeChecked()

  // The executive view collapses the table behind a keyboard-operable disclosure.
  const table = map.getByRole("table", { name: /^Markets on the map/ })
  await expect(table).toHaveCount(0)
  const disclosure = map.getByRole("button", {
    name: "Show market data table",
  })
  await expect(disclosure).toHaveAttribute("aria-expanded", "false")
  await expect(async () => {
    await disclosure.focus()
    await page.keyboard.press("Enter")
    await expect(table).toBeVisible({ timeout: 500 })
  }).toPass()
  await expect(
    map.getByRole("button", { name: "Hide market data table" })
  ).toHaveAttribute("aria-expanded", "true")
  const germany = table.getByRole("row", { name: /Germany/ })
  await expect(germany).toContainText("-31.0% YoY")
  await expect(germany).toContainText("Down more than 5% YoY")
  await expect(table.getByRole("row")).toHaveCount(14)

  const link = germany.getByRole("link", { name: "Germany" })
  await link.focus()
  await expect(link).toHaveCSS("box-shadow", /rgb/)
  await page.keyboard.press("Enter")

  await expect(page).toHaveURL(
    /\?month=2026-03&kpi=growth&region=eu&market=de$/
  )
  await expect(
    page.getByRole("heading", { name: "Executive overview: Germany" })
  ).toBeVisible()
  await expect(page.getByRole("region", { name: "Market map" })).toHaveCount(0)

  await page.goBack()
  await expect(page).toHaveURL(/\?month=2026-03&kpi=growth$/)
  await expect(
    map.getByRole("radio", { name: "Growth vs prior year" })
  ).toBeChecked()
  await page.waitForLoadState("networkidle")
  expect(errors).toEqual([])
})

test("changes the map KPI with the keyboard and explains every map class", async ({
  page,
}) => {
  await page.goto("/?region=eu")
  const map = page.getByRole("region", { name: "Market map" })
  const legend = map.getByRole("list", { name: /^Legend/ })
  await expect(legend).toContainText(
    "Not covered by the dataset (no data, not zero)"
  )
  await expect(legend).toContainText("Market outside Europe (not compared)")
  await map.getByRole("button", { name: "Show market data table" }).click()
  await expect(
    map.getByRole("table", { name: /^Markets on the map/ }).getByRole("row")
  ).toHaveCount(6)

  // Arrow keys only move focus once the toggle group has hydrated.
  const revenue = map.getByRole("radio", { name: "Revenue" })
  const growth = map.getByRole("radio", { name: "Growth vs prior year" })
  await expect(async () => {
    await revenue.focus()
    await page.keyboard.press("ArrowRight")
    await expect(growth).toBeFocused({ timeout: 500 })
  }).toPass()
  await page.keyboard.press("ArrowRight")
  await expect(
    map.getByRole("radio", { name: "Forecast attainment" })
  ).toBeFocused()
  await page.keyboard.press("Space")

  await expect(page).toHaveURL(/\?region=eu&kpi=attainment$/)
  await expect(
    page.getByRole("list", { name: "Legend: Forecast attainment" })
  ).toContainText("More than 5% below forecast")
  await expect(map.getByRole("row", { name: /Germany/ })).toContainText(
    /92\.\d\d%.*More than 5% below forecast/
  )
})

test("selecting a covered country on the map opens the same market", async ({
  page,
}) => {
  await page.goto("/?view=analyst")

  // A click before hydration has no handler yet, so retry until it navigates.
  await expect(async () => {
    await page.locator('[data-market-id="br"]').click()
    await expect(page).toHaveURL(/\?view=analyst&region=latam&market=br$/, {
      timeout: 500,
    })
  }).toPass()
  await expect(
    page.getByRole("heading", { name: "Analyst view: Brazil" })
  ).toBeVisible()
})

test("the analyst view shows the map's table without a disclosure", async ({
  page,
}) => {
  await page.goto("/?view=analyst")
  const map = page.getByRole("region", { name: "Market map" })
  await expect(
    map.getByRole("table", { name: /^Markets on the map/ }).getByRole("row")
  ).toHaveCount(14)
  await expect(
    map.getByRole("button", { name: /market data table/ })
  ).toHaveCount(0)
})
