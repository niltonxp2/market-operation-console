import type { Dataset, Period } from "./dataset"

export function portfolioRevenue(dataset: Dataset, period: Period): number {
  let total = 0
  for (const row of dataset.series) {
    if (row.period === period) total += row.actual
  }
  return total
}
