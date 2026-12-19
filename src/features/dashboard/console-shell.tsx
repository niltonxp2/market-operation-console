import { ExecutiveOverview } from "./executive-overview"
import type { Dataset } from "@/market-data/dataset"

interface ConsoleShellProps {
  dataset: Dataset
  locale: string
}

export function ConsoleShell({ dataset, locale }: ConsoleShellProps) {
  const { currency, latestPeriod } = dataset.meta

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 sm:px-6">
          <h1 className="font-heading text-lg font-semibold">
            Market Operations Console
          </h1>
          <p className="text-sm text-muted-foreground">
            Synthetic demo dataset · all figures in source {currency}, not
            converted
          </p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
        <ExecutiveOverview
          dataset={dataset}
          period={latestPeriod}
          locale={locale}
        />
      </main>
    </div>
  )
}
