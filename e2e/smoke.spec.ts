import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"

function collectBrowserErrors(page: Page): Array<string> {
  const errors: Array<string> = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })
  return errors
}

test("shows the latest month and portfolio revenue without browser errors", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)

  await page.goto("/")

  await expect(
    page.getByRole("heading", { name: "Market Operations Console" })
  ).toBeVisible()
  await expect(page.getByText("Latest available month: May 2026")).toBeVisible()
  const revenue = page.getByRole("region", {
    name: "Portfolio revenue",
    exact: true,
  })
  await expect(revenue).toContainText("USD 22,850,419")
  await page.waitForLoadState("networkidle")
  expect(errors).toEqual([])
})

test.describe("with a German browser locale", () => {
  test.use({ locale: "de-DE" })

  test("formats the month and revenue for the viewer's locale", async ({
    page,
  }) => {
    const errors = collectBrowserErrors(page)

    await page.goto("/")

    await expect(page.locator("time[datetime='2026-05']").first()).toHaveText(
      "Mai 2026"
    )
    const revenue = page.getByRole("region", {
      name: "Portfolio revenue",
      exact: true,
    })
    await expect(revenue).toContainText("22.850.419 USD")
    await page.waitForLoadState("networkidle")
    expect(errors).toEqual([])
  })
})
