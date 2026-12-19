import { expect, test } from "@playwright/test"

test("opens the executive overview on May 2026 portfolio figures", async ({
  page,
}) => {
  await page.goto("/")

  await expect(
    page.getByRole("heading", { name: "Executive overview" })
  ).toBeVisible()
  await expect(page.getByText("Latest available month: May 2026")).toBeVisible()

  const revenue = page.getByRole("region", {
    name: "Portfolio revenue",
    exact: true,
  })
  await expect(revenue).toContainText("USD 22.9M")
  await expect(revenue).toContainText("USD 22,850,419")

  const growth = page.getByRole("region", { name: "Growth vs prior year" })
  await expect(growth).toContainText("+7.3%")
  await expect(growth).toContainText("USD 21,294,644")

  const attainment = page.getByRole("region", { name: "Forecast attainment" })
  await expect(attainment).toContainText("100.45%")
  await expect(attainment).toContainText("+0.45% vs forecast")
  await expect(attainment).toContainText("USD 22,748,448 forecast")

  const attention = page.getByRole("region", {
    name: "Markets needing attention",
  })
  await expect(attention.getByRole("definition")).toHaveText(["4", "2"])
  await expect(attention.getByRole("term")).toHaveText(["At risk", "Off track"])

  const movers = page.getByRole("region", { name: "Top movers" })
  await expect(
    movers.getByRole("list").first().getByRole("listitem")
  ).toHaveText([
    /China.*\+18\.2% YoY/,
    /France.*\+11\.6% YoY/,
    /Canada.*\+10\.7% YoY/,
  ])
  // Spain is reported off track by the source despite beating its forecast.
  await expect(
    movers.getByRole("list").nth(1).getByRole("listitem")
  ).toHaveText([
    /Germany.*-9\.7% YoY.*Off track/,
    /Spain.*-4\.6% YoY.*Off track/,
  ])

  const trend = page.getByRole("region", { name: "Portfolio revenue trend" })
  await expect(
    trend.getByRole("figure", { name: "Portfolio revenue trend" })
  ).toBeVisible()
  await expect(trend).toContainText(
    /Source anomaly\s*Germany\s*March 2026\s*dip: Revenue fell 27%/
  )
})
