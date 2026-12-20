import { useId, useRef, useState } from "react"
import {
  BotMessageSquareIcon,
  CircleAlertIcon,
  InfoIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  SquareIcon,
} from "lucide-react"
import { SectionBoundary } from "@/components/section-boundary"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { MAX_QUESTION_LENGTH } from "./chat-contract"
import { CitationEvidenceList } from "./citation-evidence"
import { useAssistant } from "./use-assistant"
import type { CitationEvidenceContext } from "./citation-evidence"
import type { AnswerKind, Citation, Confidence } from "./chat-contract"
import type { AssistantTurn } from "./use-assistant"

export const EXAMPLE_QUESTIONS = [
  "Which markets are at risk this quarter?",
  "Why did Germany dip in March?",
  "How does APAC compare with Europe?",
  "What's driving the portfolio's forecast gap?",
  "Give me a full summary of portfolio health.",
] as const

const confidenceLabels: Record<Confidence, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
}

const kindLabels: Partial<Record<AnswerKind, string>> = {
  low_confidence: "Low-confidence answer",
  abstain: "Declined to answer",
}

/** Plain-language guidance for answers that should not be taken at face value. */
function qualification(
  kind: AnswerKind,
  confidence: Confidence
): { title: string; detail: string } | undefined {
  if (kind === "abstain") {
    return {
      title: "The assistant declined to answer.",
      detail:
        "The data it can see does not support a reliable answer to this question. Try rephrasing it, or check the dashboard figures directly.",
    }
  }
  if (kind === "low_confidence" || confidence === "low") {
    return {
      title: "This answer may not be reliable.",
      detail:
        "The assistant is not confident in it. Treat it as a lead to check against the dashboard figures, not as a conclusion.",
    }
  }
  return undefined
}

function citationText(citation: Citation): string {
  if (citation.label) return citation.label
  return [
    citation.marketId,
    citation.regionId,
    citation.productId,
    citation.period,
  ]
    .filter(Boolean)
    .join(" · ")
}

/** Announced once per state change, never per token. */
function announcement(turn: AssistantTurn | undefined): string {
  if (!turn) return ""
  switch (turn.status) {
    case "waiting":
    case "streaming":
      return "The demo assistant is answering."
    case "complete": {
      const { confidence, citations, kind } = turn.answer
      const count = citations.length
      return [
        "Answer complete.",
        kindLabels[kind] ? `${kindLabels[kind]}.` : "",
        `${confidenceLabels[confidence]} confidence,`,
        `${count} ${count === 1 ? "citation" : "citations"}.`,
      ]
        .filter(Boolean)
        .join(" ")
    }
    case "stopped":
      return "Generation stopped. The partial answer is marked incomplete."
    case "failed":
      return `The answer failed. ${turn.message}`
  }
}

export function AssistantPanel({
  className,
  evidence,
  fetch: fetchImpl,
}: {
  className?: string
  /** Lets citations preview their source data and open it in the dashboard. */
  evidence?: CitationEvidenceContext
  /** Overrides the network for tests. */
  fetch?: typeof fetch
}) {
  // Held outside the boundary so a render failure never loses the conversation
  // or interrupts a streaming answer.
  const assistant = useAssistant(fetchImpl)
  return (
    <SectionBoundary name="Demo assistant" className={className}>
      <AssistantView
        className={className}
        evidence={evidence}
        assistant={assistant}
      />
    </SectionBoundary>
  )
}

function AssistantView({
  className,
  evidence,
  assistant,
}: {
  className?: string
  evidence?: CitationEvidenceContext
  assistant: ReturnType<typeof useAssistant>
}) {
  const { turns, busy, ask, stop, retry } = assistant
  const [draft, setDraft] = useState("")
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const headingId = useId()
  const inputId = useId()

  function submit(question: string) {
    if (busy || question.trim() === "") return
    setDraft("")
    void ask(question)
  }

  // The Stop and Retry buttons unmount when used; keep focus in the panel.
  function stopAnswer() {
    stop()
    inputRef.current?.focus()
  }

  function retryAnswer() {
    inputRef.current?.focus()
    void retry()
  }

  return (
    <aside
      aria-labelledby={headingId}
      className={cn(
        "flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground",
        className
      )}
    >
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <h2
            id={headingId}
            className="flex items-center gap-2 font-heading text-base font-semibold"
          >
            <BotMessageSquareIcon aria-hidden className="size-4" />
            Demo assistant
          </h2>
          <Badge variant="interpretation">Interpretation</Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Canned answers from a fixture service, not a live model. Answers
          interpret the data; the dashboard shows the reported figures.
        </p>
      </header>

      <div role="status" className="sr-only">
        {announcement(turns.at(-1))}
      </div>

      {turns.length > 0 && (
        <ol aria-label="Conversation" className="flex flex-col gap-4">
          {turns.map((turn, index) => (
            <li key={turn.id} className="flex flex-col gap-2">
              <p className="self-end rounded-lg bg-muted px-3 py-2 text-sm">
                <span className="sr-only">You asked: </span>
                {turn.question}
              </p>
              <SectionBoundary name="Assistant answer">
                <AnswerView
                  turn={turn}
                  evidence={evidence}
                  onRetry={index === turns.length - 1 ? retryAnswer : undefined}
                />
              </SectionBoundary>
            </li>
          ))}
        </ol>
      )}

      <section aria-label="Example questions" className="flex flex-col gap-2">
        <h3 className="text-xs font-medium text-muted-foreground">
          Try an example
        </h3>
        <ul className="flex flex-wrap gap-2">
          {EXAMPLE_QUESTIONS.map((question) => (
            <li key={question}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-auto py-1 text-left whitespace-normal"
                disabled={busy}
                onClick={() => submit(question)}
              >
                {question}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          submit(draft)
        }}
      >
        <Label htmlFor={inputId}>Ask the demo assistant</Label>
        <Textarea
          ref={inputRef}
          id={inputId}
          value={draft}
          maxLength={MAX_QUESTION_LENGTH}
          rows={2}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault()
              submit(draft)
            }
          }}
        />
        <div className="flex justify-end gap-2">
          {busy && (
            <Button type="button" variant="outline" onClick={stopAnswer}>
              <SquareIcon aria-hidden />
              Stop
            </Button>
          )}
          <Button type="submit" disabled={busy || draft.trim() === ""}>
            Ask
          </Button>
        </div>
      </form>
    </aside>
  )
}

function AnswerView({
  turn,
  evidence,
  onRetry,
}: {
  turn: AssistantTurn
  evidence?: CitationEvidenceContext
  onRetry?: () => void
}) {
  const inProgress = turn.status === "waiting" || turn.status === "streaming"
  return (
    <article
      aria-label="Assistant answer"
      aria-busy={inProgress}
      className="flex flex-col gap-2 rounded-lg border border-interpretation-border bg-interpretation p-3 text-sm text-interpretation-foreground"
    >
      <p className="text-xs font-medium tracking-wide uppercase">
        Assistant interpretation
      </p>
      {turn.status === "waiting" ? (
        <p className="flex items-center gap-2">
          <LoaderCircleIcon
            aria-hidden
            className="size-4 motion-safe:animate-spin"
          />
          Waiting for the demo assistant…
        </p>
      ) : (
        turn.text !== "" && (
          <p
            data-testid="answer-text"
            className={cn(
              "whitespace-pre-wrap",
              (turn.status === "stopped" || turn.status === "failed") &&
                "border-l-2 border-dashed border-interpretation-border pl-2"
            )}
          >
            {turn.text}
            {(turn.status === "stopped" || turn.status === "failed") && (
              <span aria-hidden>…</span>
            )}
          </p>
        )
      )}
      {turn.status === "streaming" && (
        <p className="flex items-center gap-2 text-xs">
          <LoaderCircleIcon
            aria-hidden
            className="size-3 motion-safe:animate-spin"
          />
          Answering…
        </p>
      )}
      {turn.status === "complete" && (
        <AnswerMetadata turn={turn} evidence={evidence} />
      )}
      {turn.status === "stopped" && (
        <p className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline">Partial answer</Badge>
          {turn.text === ""
            ? "You stopped generation before any text arrived."
            : "You stopped generation, so this answer is incomplete. It has no confidence or citations."}
        </p>
      )}
      {/* The status region announces the failure; this alert stays visible. */}
      {turn.status === "failed" && (
        <Alert variant="destructive" role="group" aria-label="Answer failure">
          <CircleAlertIcon aria-hidden />
          <AlertTitle>The answer failed</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2 [&_p:not(:last-child)]:mb-0">
            <p>{turn.message}</p>
            {turn.text !== "" && (
              <p>
                The text above is partial and has no confidence or citations.
              </p>
            )}
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                <RotateCcwIcon aria-hidden />
                Retry
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
    </article>
  )
}

function AnswerMetadata({
  turn,
  evidence,
}: {
  turn: Extract<AssistantTurn, { status: "complete" }>
  evidence?: CitationEvidenceContext
}) {
  const { confidence, citations, kind } = turn.answer
  const note = qualification(kind, confidence)
  return (
    <>
      {note && (
        <Alert
          role="note"
          className="border-interpretation-border bg-transparent text-interpretation-foreground"
        >
          <InfoIcon aria-hidden />
          <AlertTitle>{note.title}</AlertTitle>
          <AlertDescription className="text-interpretation-foreground">
            {note.detail}
          </AlertDescription>
        </Alert>
      )}
      <footer className="flex flex-col gap-2 border-t border-interpretation-border pt-2 text-xs">
        <p className="flex flex-wrap gap-x-3 gap-y-1">
          <span>
            Confidence:{" "}
            <span className="font-medium">{confidenceLabels[confidence]}</span>
          </span>
          {kindLabels[kind] && (
            <span className="font-medium">{kindLabels[kind]}</span>
          )}
        </p>
        {citations.length > 0 ? (
          <div>
            <p className="font-medium">Citations</p>
            {evidence ? (
              <CitationEvidenceList
                citations={citations}
                label={citationText}
                {...evidence}
              />
            ) : (
              <ul className="list-disc pl-4">
                {citations.map((citation, index) => (
                  <li key={index}>{citationText(citation)}</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p>No citations.</p>
        )}
      </footer>
    </>
  )
}
