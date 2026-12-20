import { useNavigate } from "@tanstack/react-router"
import { BarChart3Icon, TableIcon } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { formatMonth } from "@/market-data/format"
import { monthSearch } from "./dashboard-search"
import { preloadAnalystCards } from "./lazy-sections"
import type { DashboardState } from "./dashboard-search"
import type { Dataset, Period } from "@/market-data/dataset"

const ALL_PRODUCTS = "all"

/** Month, product and view selections; each commits a browser history entry. */
export function DashboardControls({
  dataset,
  locale,
  state,
}: {
  dataset: Dataset
  locale: string
  state: DashboardState
}) {
  const navigate = useNavigate({ from: "/" })
  const { latestPeriod, periods } = dataset.meta

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="dashboard-month" className="text-xs font-medium">
          Month
        </label>
        <Select
          value={state.period}
          onValueChange={(month: Period) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                month: monthSearch(dataset, month),
              }),
            })
          }
        >
          <SelectTrigger id="dashboard-month" className="min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {[...periods].reverse().map((period) => (
                <SelectItem key={period} value={period}>
                  {formatMonth(period, locale)}
                  {period === latestPeriod ? " (latest)" : ""}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="dashboard-product" className="text-xs font-medium">
          Product
        </label>
        <Select
          value={state.scope.productId ?? ALL_PRODUCTS}
          onValueChange={(product) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                product: product === ALL_PRODUCTS ? undefined : product,
              }),
            })
          }
        >
          <SelectTrigger id="dashboard-product" className="min-w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_PRODUCTS}>All products</SelectItem>
              {dataset.products.map((product) => (
                <SelectItem key={product.id} value={product.id}>
                  {product.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        spacing={0}
        aria-label="View"
        value={state.view}
        onValueChange={(view) => {
          // A single toggle group reports "" when the active item is pressed again.
          if (view !== "executive" && view !== "analyst") return
          void navigate({
            search: (prev) => ({
              ...prev,
              view: view === "analyst" ? "analyst" : undefined,
            }),
          })
        }}
      >
        <ToggleGroupItem value="executive">
          <BarChart3Icon data-icon="inline-start" aria-hidden="true" />
          Executive
        </ToggleGroupItem>
        <ToggleGroupItem
          value="analyst"
          onPointerEnter={preloadAnalystCards}
          onFocus={preloadAnalystCards}
        >
          <TableIcon data-icon="inline-start" aria-hidden="true" />
          Analyst
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  )
}
