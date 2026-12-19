import { createFileRoute } from "@tanstack/react-router"
import { useEffect } from "react"
import { ConsoleShell } from "@/features/dashboard/console-shell"
import {
  dashboardState,
  isNormalized,
  normalizeDashboardSearch,
  parseDashboardSearch,
} from "@/features/dashboard/dashboard-search"
import {
  ConsoleLoadError,
  DatasetRejected,
} from "@/features/dashboard/load-errors"
import { getConsoleData } from "@/market-data/console-data"
import type { Dataset } from "@/market-data/dataset"

export const Route = createFileRoute("/")({
  validateSearch: parseDashboardSearch,
  loader: () => getConsoleData(),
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
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  // Search validation cannot see the dataset, so compatibility is normalized
  // here: the page renders the normalized state and the URL is replaced to match.
  const normalized = normalizeDashboardSearch(dataset, search)
  const needsReplace = !isNormalized(search, normalized)

  useEffect(() => {
    if (needsReplace) void navigate({ search: normalized, replace: true })
  }, [needsReplace, normalized, navigate])

  return (
    <ConsoleShell
      dataset={dataset}
      locale={locale}
      state={dashboardState(dataset, normalized)}
    />
  )
}
