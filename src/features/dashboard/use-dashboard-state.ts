import { useNavigate, useSearch } from "@tanstack/react-router"
import { useEffect } from "react"
import {
  dashboardState,
  isNormalized,
  normalizeDashboardSearch,
} from "./dashboard-search"
import type { DashboardState } from "./dashboard-search"
import type { Dataset } from "@/market-data/dataset"

/**
 * Reads the dashboard state from the URL. Search validation cannot see the
 * dataset, so compatibility is normalized here: callers render the normalized
 * state and the URL is replaced to match.
 */
export function useDashboardState(dataset: Dataset): DashboardState {
  const search = useSearch({ from: "/" })
  const navigate = useNavigate({ from: "/" })
  const normalized = normalizeDashboardSearch(dataset, search)
  const needsReplace = !isNormalized(search, normalized)

  useEffect(() => {
    if (needsReplace) void navigate({ search: normalized, replace: true })
  }, [needsReplace, normalized, navigate])

  return dashboardState(dataset, normalized)
}
