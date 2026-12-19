import { createFileRoute } from "@tanstack/react-router"
import { ConsoleShell } from "@/features/dashboard/console-shell"
import { DatasetError } from "@/features/dashboard/dataset-error"
import { getConsoleData } from "@/market-data/console-data"

export const Route = createFileRoute("/")({
  loader: () => getConsoleData(),
  // The snapshot is immutable for the lifetime of the server process.
  staleTime: Infinity,
  component: ConsoleRoute,
  errorComponent: DatasetError,
})

function ConsoleRoute() {
  return <ConsoleShell {...Route.useLoaderData()} />
}
