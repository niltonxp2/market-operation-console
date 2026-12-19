import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatCurrency, formatMonth } from "@/market-data/format"
import { portfolioRevenue } from "@/market-data/metrics"
import type { ConsoleData } from "@/market-data/console-data"

export function ConsoleShell({ dataset, locale }: ConsoleData) {
  const { currency, latestPeriod } = dataset.meta
  const revenue = portfolioRevenue(dataset, latestPeriod)
  const monthLabel = formatMonth(latestPeriod, locale)

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-6 py-4">
          <h1 className="font-heading text-lg font-semibold">
            Market Operations Console
          </h1>
          <p className="text-sm text-muted-foreground">
            Synthetic demo dataset · all figures in source {currency}, not
            converted
          </p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-6">
        <section aria-labelledby="portfolio-revenue-title" className="max-w-sm">
          <Card>
            <CardHeader>
              <CardTitle id="portfolio-revenue-title">
                Portfolio revenue
              </CardTitle>
              <CardDescription>
                Latest available month:{" "}
                <time dateTime={latestPeriod}>{monthLabel}</time>
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-1">
              <p
                className="font-heading text-3xl font-semibold tabular-nums"
                data-testid="portfolio-revenue"
              >
                {formatCurrency(revenue, { currency, locale, compact: true })}
              </p>
              <p className="text-muted-foreground tabular-nums">
                {formatCurrency(revenue, { currency, locale })} actual revenue
                across all markets and products
              </p>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}
