import { expect, test } from "@playwright/test"
import { collectBrowserErrors } from "./browser-errors"

test("restores a peer comparison from a shared URL with exact values and labeled scales", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)
  await page.goto("/?view=analyst&month=2026-03&peers=jp,fr,de")

  const card = page.getByRole("region", { name: "Peer comparison" })
  await expect(
    card.getByRole("figure", {
      name: "Peer comparison radar: Germany, France, Japan, March 2026",
    })
  ).toBeVisible()
  await expect(card.getByRole("list", { name: "Legend: peers" })).toHaveText(
    /Germany\s*\(solid line\)\s*France\s*\(dashed line\)\s*Japan\s*\(dotted line\)/
  )

  const table = card.getByRole("table")
  await expect(table.getByRole("columnheader")).toHaveText([
    "Measure",
    "Germany",
    "France",
    "Japan",
    "Axis scale",
  ])
  const row = (measure: string) =>
    table
      .getByRole("row", { name: new RegExp(`^${measure}`) })
      .getByRole("cell")
  await expect(row("Actual revenue")).toHaveText([
    "USD 1,211,930",
    "USD 1,498,098",
    "USD 2,807,576",
    "USD 0 – USD 3M",
  ])
  await expect(row("Units")).toHaveText(["5,524", "6,817", "12,701", "0 – 15K"])
  await expect(row("Growth vs prior year")).toHaveText([
    "-31.0%",
    "+7.0%",
    "+12.9%",
    "-40.0% – +20.0%",
  ])
  await expect(row("Forecast attainment")).toHaveText([
    "92.2%",
    "96.5%",
    "103.8%",
    "90.0% – 105.0%",
  ])
  // Share is a latest-month source figure: identified as unavailable, never plotted as zero.
  await expect(row("Market share")).toHaveText([
    "Unavailable",
    "Unavailable",
    "Unavailable",
    "Not plotted: Source status and share are reported for the latest month only",
  ])
  await expect(card).toContainText(
    "Not plotted because unavailable: Market share (source)."
  )
  await expect(card.locator(".peer-axis-label")).toHaveCount(4)

  // The same set restored in canonical order, so it has one URL.
  await expect(page).toHaveURL(/peers=de%2Cfr%2Cjp$/)
  await page.waitForLoadState("networkidle")
  expect(errors).toEqual([])
})

test("chooses peers with the keyboard and normalizes incompatible ones", async ({
  page,
}) => {
  await page.goto("/?view=analyst&peers=atlantis,eu,de,apac,eu")
  await expect(page).toHaveURL(/peers=eu%2Capac$/)

  const card = page.getByRole("region", { name: "Peer comparison" })
  const picker = card.getByRole("toolbar", { name: "Peer regions" })
  await expect(picker.getByRole("button", { pressed: true })).toHaveText([
    "Europe",
    "APAC",
  ])
  // Regions have no source share, so it is listed as unavailable.
  await expect(
    card
      .getByRole("row", { name: /^Market share/ })
      .getByRole("cell")
      .last()
  ).toHaveText("Not plotted: Source share is reported for markets, not regions")

  // Toggling only works once hydrated.
  const latam = picker.getByRole("button", { name: "LATAM" })
  await expect(async () => {
    await latam.focus()
    await page.keyboard.press("Space")
    await expect(page).toHaveURL(/peers=eu%2Capac%2Clatam$/, {
      timeout: 500,
    })
  }).toPass()
  await expect(latam).toHaveAttribute("aria-pressed", "true")
  await expect(card.getByRole("table").getByRole("columnheader")).toHaveText([
    "Measure",
    "Europe",
    "APAC",
    "LATAM",
    "Axis scale",
  ])

  // Peers are shareable state: Back restores the previous set.
  await page.goBack()
  await expect(page).toHaveURL(/peers=eu%2Capac$/)
  await expect(latam).toHaveAttribute("aria-pressed", "false")
})
