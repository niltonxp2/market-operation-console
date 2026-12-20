import { expect, test } from "@playwright/test"
import { collectBrowserErrors } from "./browser-errors"

test("selects a heatmap cell with the keyboard and opens its market and month", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)
  await page.goto("/?view=analyst&region=eu")

  const heatmap = page.getByRole("region", {
    name: "Forecast variance heatmap",
  })
  const grid = heatmap.getByRole("grid", {
    name: /^Forecast variance by market and month: Markets in Europe/,
  })
  await expect(grid.getByRole("row")).toHaveCount(6)
  await expect(
    grid
      .getByRole("row", { name: /Germany/ })
      .getByRole("gridcell")
      .last()
  ).toHaveText("24 of 24")

  // One tab stop: the latest month of the first market. Arrow keys only move once hydrated.
  const start = grid.getByRole("link", { name: /^Germany, May 2026: -7\.8%/ })
  await expect(start).toHaveAttribute("tabindex", "0")
  const april = grid.getByRole("link", { name: /^Germany, April 2026:/ })
  await expect(async () => {
    await start.focus()
    await page.keyboard.press("ArrowLeft")
    await expect(april).toBeFocused({ timeout: 500 })
  }).toPass()
  await page.keyboard.press("ArrowLeft")
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowUp")

  const march = grid.getByRole("link", {
    name: "Germany, March 2026: -7.8% vs forecast, 5% or more below forecast; source anomaly, dip",
  })
  await expect(march).toBeFocused()
  await expect(march).toHaveAttribute("tabindex", "0")
  await expect(april).toHaveAttribute("tabindex", "-1")
  await page.keyboard.press("Enter")

  await expect(page).toHaveURL(
    /\?view=analyst&region=eu&market=de&month=2026-03$/
  )
  await expect(
    page.getByRole("heading", { name: "Analyst view: Germany" })
  ).toBeVisible()
  await expect(page.getByText("Selected month: March 2026")).toBeVisible()
  await expect(
    page.getByRole("region", { name: "Scope metrics" })
  ).toContainText("USD 1,211,930")

  // The observation stays in context: the region's heatmap marks the selected cell.
  const selected = grid.getByRole("link", {
    name: /^Germany, March 2026: .*; selected$/,
  })
  await expect(selected).toHaveAttribute("aria-current", "page")
  await expect(selected).toBeFocused()
  await expect(
    grid.getByRole("columnheader", { name: "Mar 26 (selected month)" })
  ).toBeVisible()

  await page.goBack()
  await expect(page).toHaveURL(/\?view=analyst&region=eu$/)
  await page.waitForLoadState("networkidle")
  expect(errors).toEqual([])
})

test("distinguishes source anomalies and variance classes without color", async ({
  page,
}) => {
  await page.goto("/?view=analyst&product=calyx")

  const heatmap = page.getByRole("region", {
    name: "Forecast variance heatmap",
  })
  await expect(heatmap).toContainText(
    "for all markets in every month, Calyx only"
  )
  await expect(heatmap.getByRole("grid").getByRole("row")).toHaveCount(14)
  const legend = heatmap.getByRole("list", {
    name: "Legend: calculated forecast variance",
  })
  await expect(legend).toContainText("Exactly on forecast")
  await expect(legend).toContainText("Unavailable: zero forecast")
  await expect(legend).toContainText(
    "Source anomaly: reported by the source for the whole market, not calculated (1 cell)"
  )
  const anomaly = heatmap.getByRole("link", { name: /source anomaly, dip/ })
  await expect(anomaly).toHaveCount(1)
  await expect(anomaly).toHaveAttribute("title", /Revenue fell 27%/)
  await expect(anomaly).toHaveText(/^[+-]\d+\.\d%$/)
})
