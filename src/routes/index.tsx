import { createFileRoute } from "@tanstack/react-router"
import { ConsoleShell } from "@/features/dashboard/console-shell"
import { parseDashboardSearch } from "@/features/dashboard/dashboard-search"
import {
  ConsoleLoadError,
  DatasetRejected,
} from "@/features/dashboard/load-errors"
import { useDashboardState } from "@/features/dashboard/use-dashboard-state"
import { getConsoleData } from "@/market-data/console-data"
import type { Dataset } from "@/market-data/dataset"

export const Route = createFileRoute("/")({
  validateSearch: parseDashboardSearch,
  loader: async () => {
    // The server renders lazily loaded sections in full, never their Skeleton.
    if (import.meta.env.SSR) {
      const { loadAllSections } =
        await import("@/features/dashboard/lazy-sections")
      await loadAllSections()
    }
    return getConsoleData()
  },
  // The snapshot is immutable for the lifetime of the server process.
  staleTime: Infinity,
  component: ConsoleRoute,
  errorComponent: ConsoleLoadError,
})

function ConsoleRoute() {
  const data = Route.useLoaderData()
  if (data.status === "rejected") return <DatasetRejected />
  return <Dashboard dataset={data.dataset} locale={data.locale} />
}

function Dashboard({ dataset, locale }: { dataset: Dataset; locale: string }) {
  const state = useDashboardState(dataset)
  return <ConsoleShell dataset={dataset} locale={locale} state={state} />
}
