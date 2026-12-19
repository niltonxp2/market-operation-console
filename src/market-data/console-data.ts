import { createServerFn } from "@tanstack/react-start"
import { getRequestHeader } from "@tanstack/react-start/server"
import starterData from "../../frontend-assignment-starter-pack/data.json"
import { DatasetValidationError, parseDataset } from "./dataset"
import { resolveLocale } from "./format"
import type { Dataset } from "./dataset"

type Verification =
  { status: "verified"; dataset: Dataset } | { status: "rejected" }

let verification: Verification | undefined

function verifyDataset(): Verification {
  try {
    return { status: "verified", dataset: parseDataset(starterData) }
  } catch (error) {
    if (!(error instanceof DatasetValidationError)) throw error
    console.error(error.message)
    return { status: "rejected" }
  }
}

export type ConsoleData =
  | { status: "verified"; dataset: Dataset; locale: string }
  | { status: "rejected" }

/** Typed server boundary: only a dataset that passed validation reaches the UI. */
export const getConsoleData = createServerFn({ method: "GET" }).handler(
  (): ConsoleData => {
    verification ??= verifyDataset()
    if (verification.status === "rejected") return verification
    return {
      status: "verified",
      dataset: verification.dataset,
      locale: resolveLocale(getRequestHeader("accept-language")),
    }
  }
)
