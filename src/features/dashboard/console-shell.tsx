import { SectionBoundary } from "@/components/section-boundary"
import { MarketAlerts } from "@/features/alerts/market-alerts"
import { AssistantPanel } from "@/features/assistant/assistant-panel"
import { formatMonth } from "@/market-data/format"
import { AnalystView } from "./analyst-view"
import { DashboardControls } from "./dashboard-controls"
import { DrillPathBreadcrumb, scopeLabel } from "./drill-path"
import { ExecutiveOverview } from "./executive-overview"
import { MarketMap } from "./market-map"
import type { DashboardState } from "./dashboard-search"
import type { Dataset } from "@/market-data/dataset"

interface ConsoleShellProps {
  dataset: Dataset
  locale: string
  state: DashboardState
}

export function ConsoleShell({ dataset, locale, state }: ConsoleShellProps) {
  const { currency, latestPeriod } = dataset.meta
  const { period, scope, view, mapKpi, peers } = state
  const isLatest = period === latestPeriod

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-[96rem] flex-col gap-1 px-4 py-4 sm:px-6">
          <h1 className="font-heading text-lg font-semibold">
            Market Operations Console
          </h1>
          <p className="text-sm text-muted-foreground">
            Synthetic demo dataset · all figures in source {currency}, not
            converted
          </p>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[96rem] flex-col gap-6 px-4 py-6 sm:px-6 xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <main className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-2">
              <DrillPathBreadcrumb dataset={dataset} scope={scope} />
              <div className="flex flex-col gap-1">
                <h2 className="font-heading text-xl font-semibold">
                  {view === "analyst" ? "Analyst view" : "Executive overview"}:{" "}
                  {scopeLabel(dataset, scope)}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {isLatest ? "Latest available month" : "Selected month"}:{" "}
                  <time
                    dateTime={period}
                    className="font-medium text-foreground"
                  >
                    {formatMonth(period, locale)}
                  </time>
                </p>
              </div>
            </div>
            <DashboardControls
              dataset={dataset}
              locale={locale}
              state={state}
            />
          </div>
          {view === "analyst" ? (
            <AnalystView
              dataset={dataset}
              scope={scope}
              period={period}
              locale={locale}
              peers={peers}
            />
          ) : (
            <ExecutiveOverview
              dataset={dataset}
              scope={scope}
              period={period}
              locale={locale}
            />
          )}
          {scope.marketId === undefined && (
            <SectionBoundary name="Market map">
              <MarketMap
                dataset={dataset}
                scope={scope}
                period={period}
                locale={locale}
                kpi={mapKpi}
                collapseTable={view !== "analyst"}
              />
            </SectionBoundary>
          )}
          <SectionBoundary name="My market alerts">
            <MarketAlerts
              dataset={dataset}
              period={period}
              locale={locale}
              matchDetail={view === "analyst" ? "table" : "summary"}
            />
          </SectionBoundary>
        </main>
        {/* Outside <main>: assistant interpretation is not authoritative data. */}
        <AssistantPanel
          evidence={{ dataset, locale }}
          className="xl:sticky xl:top-6 xl:max-h-[calc(100svh-3rem)] xl:overflow-y-auto"
        />
      </div>
    </div>
  )
}
