import { expect, test } from "@playwright/test"
import { collectBrowserErrors } from "./browser-errors"

test("verifies an assistant citation in its source preview and the dashboard", async ({
  page,
}) => {
  const errors = collectBrowserErrors(page)
  // A conflicting drill path and product filter the citation must discard.
  await page.goto("/?region=apac&product=veltrix")
  await expect(
    page.getByRole("heading", { name: "Executive overview: Veltrix in APAC" })
  ).toBeVisible()

  const assistant = page.getByRole("complementary", { name: "Demo assistant" })
  await assistant
    .getByRole("button", { name: "Why did Germany dip in March?" })
    .click()
  const answer = assistant.getByRole("article", { name: "Assistant answer" })
  await expect(answer).toContainText("Confidence: High")

  const citation = answer.getByRole("button", {
    name: "Germany, Mar 2026 (largest dip): preview source data",
  })
  await citation.click()

  const preview = page.getByRole("dialog", { name: "Germany, March 2026" })
  await expect(preview).toBeVisible()
  await expect(
    preview.getByRole("heading", { name: "Germany, March 2026" })
  ).toBeFocused()
  await expect(preview).toContainText("Reported source data")
  const figures = preview.getByRole("region", { name: "Cited figures" })
  await expect(figures).toContainText("USD 1,211,930")
  await expect(figures).toContainText("-31.0% YoY")
  await expect(
    preview.getByRole("table").getByRole("row").nth(1)
  ).toContainText(/Veltrix.*USD\s427,196/)

  // Closing returns focus to the citation without touching the dashboard.
  await page.keyboard.press("Escape")
  await expect(preview).toBeHidden()
  await expect(citation).toBeFocused()
  await expect(page).toHaveURL(/\/\?region=apac&product=veltrix$/)

  await citation.click()
  await preview
    .getByRole("link", { name: "Open Germany, March 2026 in the dashboard" })
    .click()
  await expect(preview).toBeHidden()
  await expect(citation).toBeFocused()

  // The cited scope and month replace the conflicting region and product.
  await expect(page).toHaveURL(/\/\?month=2026-03&region=eu&market=de$/)
  await expect(
    page.getByRole("heading", { name: "Executive overview: Germany" })
  ).toBeVisible()
  await expect(page.getByText("Selected month: March 2026")).toBeVisible()
  await expect(
    page.getByRole("region", { name: "Revenue", exact: true })
  ).toContainText("USD 1,211,930")
  await expect(answer).toContainText("Germany's revenue fell")

  await page.goBack()
  await expect(page).toHaveURL(/\/\?region=apac&product=veltrix$/)
  await expect(
    page.getByRole("heading", { name: "Executive overview: Veltrix in APAC" })
  ).toBeVisible()
  await expect(answer).toContainText("Confidence: High")

  await page.goForward()
  await expect(page).toHaveURL(/\/\?month=2026-03&region=eu&market=de$/)
  await expect(
    page.getByRole("region", { name: "Revenue", exact: true })
  ).toContainText("USD 1,211,930")
  await expect(assistant.getByRole("listitem").first()).toContainText(
    "Why did Germany dip in March?"
  )
  expect(errors).toEqual([])
})

test("a product citation opens the product within its market", async ({
  page,
}) => {
  await page.goto("/?view=analyst")
  const assistant = page.getByRole("complementary", { name: "Demo assistant" })
  await assistant
    .getByRole("button", { name: "Why did Germany dip in March?" })
    .click()
  await assistant
    .getByRole("button", {
      name: "Nuvora in Germany, Mar 2026 (largest product fall): preview source data",
    })
    .click()
  await page
    .getByRole("dialog", { name: "Nuvora in Germany, March 2026" })
    .getByRole("link", { name: /in the dashboard$/ })
    .click()

  await expect(page).toHaveURL(
    /\/\?month=2026-03&view=analyst&region=eu&market=de&product=nuvora$/
  )
  await expect(
    page.getByRole("heading", { name: "Analyst view: Nuvora in Germany" })
  ).toBeVisible()
})
