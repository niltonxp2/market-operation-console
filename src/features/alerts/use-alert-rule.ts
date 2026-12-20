import { useEffect, useRef, useState } from "react"
import type { AlertRule, AlertStorage } from "./alert-rule"

export type AlertRuleProblem =
  | { kind: "load"; message: string }
  /** `restored` is false when a newer save is still pending and stays displayed. */
  | { kind: "save"; message: string; restored: boolean }

export type SavedAlertRule =
  | { status: "loading" }
  | {
      status: "ready"
      /** The rule the dashboard shows: the latest requested save, optimistically. */
      rule: AlertRule | null
      saving: boolean
      problem: AlertRuleProblem | undefined
      /** Changes whenever the rule changes other than by the analyst's own save: on load and on rollback. */
      revision: number
    }

function errorMessage(error: unknown) {
  // Storage throws DOMException, which is not an Error in every realm.
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? error.message
      : undefined
  return typeof message === "string" && message !== ""
    ? message
    : "The browser rejected the request."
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
    const settled = (rule: AlertRule | null, problem?: AlertRuleProblem) => {
      if (!active) return
      persisted.current = rule
      setState({ status: "ready", rule, saving: false, problem, revision: 0 })
    }
    writes.current = storage.load().then(
      (rule) => settled(rule),
      (error: unknown) =>
        settled(null, { kind: "load", message: errorMessage(error) })
    )
    return () => {
      active = false
    }
  }, [storage])

  function save(rule: AlertRule | null) {
    const id = ++latestSave.current
    const isLatest = () => id === latestSave.current
    setState((current) => ({
      status: "ready",
      rule,
      saving: true,
      problem: undefined,
      revision: current.status === "ready" ? current.revision : 0,
    }))
    writes.current = writes.current
      .then(() => storage.save(rule))
      .then(
        () => {
          persisted.current = rule
          if (!isLatest()) return
          setState((current) =>
            current.status === "ready"
              ? { ...current, rule, saving: false, problem: undefined }
              : current
          )
        },
        (error: unknown) => {
          const restored = isLatest()
          setState((current) => {
            if (current.status !== "ready") return current
            const problem = {
              kind: "save",
              message: errorMessage(error),
              restored,
            } as const
            return restored
              ? {
                  status: "ready",
                  rule: persisted.current,
                  saving: false,
                  problem,
                  revision: current.revision + 1,
                }
              : { ...current, problem }
          })
        }
      )
  }

  return { state, save }
}
