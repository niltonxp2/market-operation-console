import { createServerFn } from "@tanstack/react-start"
import { getRequestHeader } from "@tanstack/react-start/server"
import starterData from "../../frontend-assignment-starter-pack/data.json"
import { parseDataset } from "./dataset"
import { resolveLocale } from "./format"
import type { Dataset } from "./dataset"

let validated: Dataset | undefined

function validatedDataset(): Dataset {
  validated ??= parseDataset(starterData)
  return validated
}

export interface ConsoleData {
  dataset: Dataset
  locale: string
}

/** Typed server boundary: only a dataset that passed validation reaches the UI. */
export const getConsoleData = createServerFn({ method: "GET" }).handler(
  (): ConsoleData => ({
    dataset: validatedDataset(),
    locale: resolveLocale(getRequestHeader("accept-language")),
  })
)
