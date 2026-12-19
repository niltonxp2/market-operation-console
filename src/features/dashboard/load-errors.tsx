import { CircleAlertIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

function LoadAlert({ title, children }: { title: string; children: string }) {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-center p-6">
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{children}</AlertDescription>
      </Alert>
    </main>
  )
}

export function DatasetRejected() {
  return (
    <LoadAlert title="The market dataset could not be verified">
      Figures are withheld because the source data failed validation. Showing
      them could present plausible but incorrect numbers.
    </LoadAlert>
  )
}

export function ConsoleLoadError() {
  return (
    <LoadAlert title="The console could not be loaded">
      Something went wrong while loading the console. Reload the page to try
      again.
    </LoadAlert>
  )
}
