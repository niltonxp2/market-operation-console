import { describe, expect, it } from "vitest"
import { formatCurrency } from "./format"

describe("formatCurrency", () => {
  it("drops a trailing zero fraction in compact notation", () => {
    const compact = (amount: number) =>
      formatCurrency(amount, {
        currency: "USD",
        locale: "en-US",
        compact: true,
      }).replace(/\s/g, " ")

    expect(compact(405_000)).toBe("USD 405K")
    expect(compact(22_850_419)).toBe("USD 22.9M")
  })
})
