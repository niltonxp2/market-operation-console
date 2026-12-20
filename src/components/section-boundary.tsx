import { Component, Fragment, createRef } from "react"
import { CircleAlertIcon, RotateCcwIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { reportRenderError } from "@/observability/reporter"
import type { ErrorInfo, ReactNode } from "react"

interface SectionBoundaryProps {
  /** Names the section in the fallback and in error reports, e.g. "Market map". */
  name: string
  /** Applied to the fallback so it keeps the section's place in the layout. */
  className?: string
  children: ReactNode
}

interface SectionBoundaryState {
  failed: boolean
  /** Bumped by Retry to remount the children from scratch. */
  attempt: number
}

/**
 * Contains a render failure to one section of the console: the section is
 * replaced by a persistent alert with Retry, and everything around it keeps
 * working.
 */
export class SectionBoundary extends Component<
  SectionBoundaryProps,
  SectionBoundaryState
> {
  state: SectionBoundaryState = { failed: false, attempt: 0 }
  private retried = false
  private retryButton = createRef<HTMLButtonElement>()
  private recoveredNote = createRef<HTMLSpanElement>()

  static getDerivedStateFromError(): Partial<SectionBoundaryState> {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    reportRenderError(this.props.name, error, info.componentStack)
  }

  componentDidUpdate() {
    if (!this.retried) return
    this.retried = false
    // The Retry button unmounts; keep focus on the section it acted on.
    if (this.state.failed) this.retryButton.current?.focus()
    else this.recoveredNote.current?.focus()
  }

  private retry = () => {
    this.retried = true
    this.setState((state) => ({ failed: false, attempt: state.attempt + 1 }))
  }

  render() {
    const { name, className, children } = this.props
    const { failed, attempt } = this.state
    if (failed) {
      return (
        <Alert variant="destructive" className={className}>
          <CircleAlertIcon aria-hidden />
          <AlertTitle>{name} could not be displayed</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2 [&_p:not(:last-child)]:mb-0">
            <p>
              Something went wrong while showing this section. The rest of the
              console still works.
            </p>
            <Button
              ref={this.retryButton}
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Retry ${name}`}
              onClick={this.retry}
            >
              <RotateCcwIcon aria-hidden />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )
    }
    return (
      <Fragment key={attempt}>
        {attempt > 0 && (
          <span ref={this.recoveredNote} tabIndex={-1} className="sr-only">
            {name} reloaded
          </span>
        )}
        {children}
      </Fragment>
    )
  }
}
