import { Link } from "@tanstack/react-router"
import { cn } from "@/lib/utils"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { scopeSearch } from "./dashboard-search"
import type { ReactNode } from "react"
import type { Dataset } from "@/market-data/dataset"
import type { Scope } from "@/market-data/metrics"

// Search params must match exactly, or every ancestor would be marked as the current page.
const exactMatch = { exact: true } as const

interface Crumb {
  label: string
  scope: Scope
}

function findName(
  entities: ReadonlyArray<{ id: string; name: string }>,
  id: string | undefined
): string | undefined {
  return entities.find((entity) => entity.id === id)?.name
}

/** Names of each level selected on the drill path. */
export function scopeNames(dataset: Dataset, scope: Scope) {
  return {
    region: findName(dataset.regions, scope.regionId),
    market: findName(dataset.markets, scope.marketId),
    product: findName(dataset.products, scope.productId),
  }
}

/** A readable name for a scope, e.g. "Veltrix in Germany" or "Portfolio". */
export function scopeLabel(dataset: Dataset, scope: Scope): string {
  const names = scopeNames(dataset, scope)
  const place = names.market ?? names.region
  if (names.product) {
    return place
      ? `${names.product} in ${place}`
      : `${names.product} across the portfolio`
  }
  return place ?? "Portfolio"
}

function crumbs(dataset: Dataset, scope: Scope): Array<Crumb> {
  const names = scopeNames(dataset, scope)
  const path: Array<Crumb> = [{ label: "Portfolio", scope: {} }]
  if (names.region) {
    path.push({ label: names.region, scope: { regionId: scope.regionId } })
  }
  if (names.market) {
    path.push({
      label: names.market,
      scope: { regionId: scope.regionId, marketId: scope.marketId },
    })
  }
  if (names.product) path.push({ label: names.product, scope })
  return path
}

/** Breadcrumbs from the portfolio to the current scope; each ancestor moves back up. */
export function DrillPathBreadcrumb({
  dataset,
  scope,
}: {
  dataset: Dataset
  scope: Scope
}) {
  const path = crumbs(dataset, scope)
  return (
    <Breadcrumb aria-label="Drill path">
      <BreadcrumbList>
        {path.map((crumb, index) => {
          const isCurrent = index === path.length - 1
          return (
            <BreadcrumbCrumb key={crumb.label} showSeparator={index > 0}>
              {isCurrent ? (
                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link
                    to="/"
                    activeOptions={exactMatch}
                    search={(prev) => ({
                      ...prev,
                      ...scopeSearch(crumb.scope),
                    })}
                  >
                    {crumb.label}
                  </Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbCrumb>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

function BreadcrumbCrumb({
  showSeparator,
  children,
}: {
  showSeparator: boolean
  children: ReactNode
}) {
  return (
    <>
      {showSeparator && <BreadcrumbSeparator />}
      <BreadcrumbItem>{children}</BreadcrumbItem>
    </>
  )
}

/** Opens a deeper scope, keeping the month, view and compatible filters. */
export function DrillLink({
  scope,
  className,
  children,
}: {
  scope: Scope
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      to="/"
      activeOptions={exactMatch}
      search={(prev) => ({ ...prev, ...scopeSearch(scope) })}
      className={cn(
        "rounded-sm font-medium text-primary underline decoration-muted-foreground underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
    >
      {children}
    </Link>
  )
}

/** Title of the next drill level, e.g. "Markets in Europe". */
export function breakdownTitle(dataset: Dataset, scope: Scope): string {
  const names = scopeNames(dataset, scope)
  if (names.market) return `Products in ${names.market}`
  if (names.region) return `Markets in ${names.region}`
  return "Regions"
}
