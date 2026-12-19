import { createFileRoute } from "@tanstack/react-router"
import { ConsoleShell } from "@/features/dashboard/console-shell"
import {
  ConsoleLoadError,
  DatasetRejected,
} from "@/features/dashboard/load-errors"
import { getConsoleData } from "@/market-data/console-data"

export const Route = createFileRoute("/")({
  loader: () => getConsoleData(),
  // The snapshot is immutable for the lifetime of the server process.
  staleTime: Infinity,
  component: ConsoleRoute,
  errorComponent: ConsoleLoadError,
})

function ConsoleRoute() {
  const data = Route.useLoaderData()
  if (data.status === "rejected") return <DatasetRejected />
  return <ConsoleShell dataset={data.dataset} locale={data.locale} />
}
