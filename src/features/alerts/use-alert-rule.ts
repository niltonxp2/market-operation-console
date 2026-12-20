import { useEffect, useRef, useState } from "react"
import type { AlertRule, AlertStorage } from "./alert-rule"

export type SavedAlertRule =
  | { status: "loading" }
  | {
      status: "ready"
      /** The rule the dashboard shows: the latest requested save, optimistically. */
      rule: AlertRule | null
      saving: boolean
      /** Why the most recent failed save was rolled back. */
      error: string | undefined
    }

function errorMessage(error: unknown) {
  // Storage throws DOMException, which is not an Error in every realm.
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? error.message
      : undefined
  return typeof message === "string" && message !== ""
    ? message
    : "The browser rejected the write."
}

/**
 * The analyst's saved alert rule. Saves apply immediately and are written to
 * storage one at a time in request order; a failed write restores the last
 * persisted rule unless a newer save is still pending. Once all writes settle,
 * the displayed rule is the persisted one.
 */
export function useAlertRule(storage: AlertStorage) {
  const [state, setState] = useState<SavedAlertRule>({ status: "loading" })
  const persisted = useRef<AlertRule | null>(null)
  const writes = useRef<Promise<unknown>>(Promise.resolve())
  const latestSave = useRef(0)

  useEffect(() => {
    let active = true
    const load = storage
      .load()
      .catch(() => null)
      .then((rule) => {
        if (!active) return
        persisted.current = rule
        setState({ status: "ready", rule, saving: false, error: undefined })
      })
    writes.current = load
    return () => {
      active = false
    }
  }, [storage])

  function save(rule: AlertRule | null) {
    const id = ++latestSave.current
    const isLatest = () => id === latestSave.current
    setState({ status: "ready", rule, saving: true, error: undefined })
    writes.current = writes.current
      .then(() => storage.save(rule))
      .then(
        () => {
          persisted.current = rule
          if (isLatest()) {
            setState({ status: "ready", rule, saving: false, error: undefined })
          }
        },
        (error: unknown) => {
          setState((current) => ({
            status: "ready",
            rule: isLatest()
              ? persisted.current
              : current.status === "ready"
                ? current.rule
                : persisted.current,
            saving: !isLatest(),
            error: errorMessage(error),
          }))
        }
      )
  }

  return { state, save }
}
