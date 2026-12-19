import { expect, test } from "@playwright/test"
import { collectBrowserErrors } from "./browser-errors"

test("drills from portfolio to a product and back up with breadcrumbs", async ({
  page,
}) => {
  await page.goto("/")
  const drillPath = page.getByRole("navigation", { name: "Drill path" })
  const breakdown = page.getByRole("region", { name: "Regions" })

  await breakdown.getByRole("link", { name: "Europe" }).click()
  await expect(page).toHaveURL(/\?region=eu$/)
  await expect(drillPath).toContainText("Portfolio")
  await expect(drillPath).toContainText("Europe")
  await expect(
    page.getByRole("region", { name: "Revenue", exact: true })
  ).toContainText("USD 7,057,380")

  await page
    .getByRole("region", { name: "Markets in Europe" })
    .getByRole("link", { name: "Germany" })
    .click()
  await expect(page).toHaveURL(/\?region=eu&market=de$/)
  await expect(
    page.getByRole("region", { name: "Source status" })
  ).toContainText("Off track")

  await page
    .getByRole("region", { name: "Products in Germany" })
    .getByRole("link", { name: "Veltrix" })
    .click()
  await expect(page).toHaveURL(/\?region=eu&market=de&product=veltrix$/)
  await expect(
    page.getByRole("region", { name: "Revenue", exact: true })
  ).toContainText("USD 574,449")
  await expect(drillPath.locator('[aria-current="page"]')).toHaveText("Veltrix")

  await drillPath.getByRole("link", { name: "Europe" }).click()
  await expect(page).toHaveURL(/\?region=eu$/)
  await drillPath.getByRole("link", { name: "Portfolio" }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(
    page.getByRole("region", { name: "Revenue", exact: true })
  ).toContainText("USD 22,850,419")
})

test("switching views keeps the month and drill path", async ({ page }) => {
  await page.goto("/?month=2026-03&region=eu&market=de")

  await page.getByRole("radio", { name: "Analyst" }).click()
  await expect(page).toHaveURL(
    /\?month=2026-03&region=eu&market=de&view=analyst$/
  )
  await expect(
    page.getByRole("heading", { name: "Analyst view: Germany" })
  ).toBeVisible()
  const metrics = page.getByRole("region", { name: "Scope metrics" })
  await expect(metrics).toContainText("USD 1,211,930")
  await expect(metrics).toContainText("-31.0% YoY")
  // Status is a latest-month source fact, not history.
  await expect(metrics).toContainText("Unavailable")

  const products = page.getByRole("region", { name: "Products in Germany" })
  await expect(
    products.getByRole("table").getByRole("row").nth(1)
  ).toContainText(/Veltrix.*USD\s427,196/)

  await page.getByRole("radio", { name: "Executive" }).click()
  await expect(page).toHaveURL(/\?month=2026-03&region=eu&market=de$/)
  await expect(
    page.getByRole("heading", { name: "Executive overview: Germany" })
  ).toBeVisible()
  await expect(page.getByText("Selected month: March 2026")).toBeVisible()
})

test("changing the month updates every metric for the scope", async ({
  page,
}) => {
  await page.goto("/")

  await page.getByRole("combobox", { name: "Month" }).click()
  await page.getByRole("option", { name: "March 2026" }).click()

  await expect(page).toHaveURL(/\?month=2026-03$/)
  await expect(
    page.getByRole("region", { name: "Revenue", exact: true })
  ).toContainText("USD 21,202,272")
  await expect(
    page.getByRole("region", { name: "Growth vs prior year" })
  ).toContainText("+3.9%")
  await expect(
    page.getByRole("region", { name: "Forecast attainment" })
  ).toContainText("100.44%")
  await expect(
    page.getByRole("region", { name: "Markets needing attention" })
  ).toContainText(
    "Source status and share are reported for the latest month only"
  )
})

test("normalizes a malformed shared URL against the dataset", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)

  await page.goto(
    "/?month=2031-13&view=analyst&region=latam&market=de&product=calyx&bogus=1"
  )

  await expect(page).toHaveURL(
    /\?view=analyst&region=eu&market=de&product=calyx$/
  )
  await expect(
    page.getByRole("heading", { name: "Analyst view: Calyx in Germany" })
  ).toBeVisible()
  await expect(page.getByText("Latest available month: May 2026")).toBeVisible()
  await expect(
    page.getByRole("region", { name: "Monthly history" })
  ).toBeVisible()
  await page.waitForLoadState("networkidle")
  expect(errors).toEqual([])
})

test("keeps the product filter through drill-down and restores selections with Back and Forward", async ({
  page,
}) => {
  await page.goto("/?month=2026-03")

  await page.getByRole("combobox", { name: "Product" }).click()
  await page.getByRole("option", { name: "Calyx" }).click()
  await expect(page).toHaveURL(/\?month=2026-03&product=calyx$/)

  await page
    .getByRole("region", { name: "Regions" })
    .getByRole("link", { name: "Europe" })
    .click()
  await expect(page).toHaveURL(/\?month=2026-03&product=calyx&region=eu$/)
  await expect(
    page.getByRole("region", { name: "Revenue", exact: true })
  ).toContainText("USD 885,755")

  await page.getByRole("radio", { name: "Analyst" }).click()
  await page
    .getByRole("region", { name: "Markets in Europe" })
    .getByRole("link", { name: "Germany" })
    .click()
  await expect(
    page.getByRole("heading", { name: "Analyst view: Calyx in Germany" })
  ).toBeVisible()
  await expect(
    page.getByRole("region", { name: "Scope metrics" })
  ).toContainText("USD 168,996")

  await page.goBack()
  await expect(
    page.getByRole("heading", { name: "Analyst view: Calyx in Europe" })
  ).toBeVisible()
  await page.goBack()
  await expect(
    page.getByRole("heading", { name: "Executive overview: Calyx in Europe" })
  ).toBeVisible()
  await page.goForward()
  await page.goForward()
  await expect(
    page.getByRole("heading", { name: "Analyst view: Calyx in Germany" })
  ).toBeVisible()
  await expect(page.getByText("Selected month: March 2026")).toBeVisible()
})

test("drills, switches view and changes month with the keyboard alone", async ({
  page,
}) => {
  await page.goto("/")

  const europe = page
    .getByRole("region", { name: "Regions" })
    .getByRole("link", { name: "Europe" })
  await europe.focus()
  await expect(europe).toHaveCSS("box-shadow", /rgb/)
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/\?region=eu$/)

  const executive = page.getByRole("radio", { name: "Executive" })
  await executive.focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("radio", { name: "Analyst" })).toBeFocused()
  await page.keyboard.press("Space")
  await expect(page).toHaveURL(/\?region=eu&view=analyst$/)

  await page.getByRole("combobox", { name: "Month" }).focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("option", { name: "May 2026" })).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("option", { name: "April 2026" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/\?region=eu&view=analyst&month=2026-04$/)

  await page
    .getByRole("navigation", { name: "Drill path" })
    .getByRole("link", { name: "Portfolio" })
    .focus()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/\?view=analyst&month=2026-04$/)
})
