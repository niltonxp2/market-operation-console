import { CircleAlertIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export function DatasetError() {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-center p-6">
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>The market dataset could not be verified</AlertTitle>
        <AlertDescription>
          Figures are withheld because the source data failed validation.
          Showing them could present plausible but incorrect numbers.
        </AlertDescription>
      </Alert>
    </main>
  )
}
