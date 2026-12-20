import { z } from "zod"

/** The starter pack's streaming contract (CONTRACT.md), shared by client and server. */

export const MAX_QUESTION_LENGTH = 500

export const chatRequestSchema = z.object({
  question: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
})

export type ChatRequest = z.infer<typeof chatRequestSchema>

export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)

export const citationSchema = z.object({
  marketId: z.string().min(1).optional(),
  regionId: z.string().min(1).optional(),
  productId: z.string().min(1).optional(),
  period: periodSchema.optional(),
  label: z.string().optional(),
})

export type Citation = z.infer<typeof citationSchema>

export const answerKindSchema = z.enum([
  "normal",
  "low_confidence",
  "abstain",
  "error",
])

export type AnswerKind = z.infer<typeof answerKindSchema>

export const confidenceSchema = z.enum(["high", "medium", "low"])

export type Confidence = z.infer<typeof confidenceSchema>

const tokenEventSchema = z.object({
  type: z.literal("token"),
  value: z.string(),
})

const doneEventSchema = z.object({
  type: z.literal("done"),
  kind: answerKindSchema,
  citations: z.array(citationSchema),
  confidence: confidenceSchema,
})

const errorEventSchema = z.object({
  type: z.literal("error"),
  message: z.string(),
})

export const chatEventSchema = z.discriminatedUnion("type", [
  tokenEventSchema,
  doneEventSchema,
  errorEventSchema,
])

export type ChatEvent = z.infer<typeof chatEventSchema>
export type DoneEvent = z.infer<typeof doneEventSchema>

export function encodeChatEvent(event: ChatEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`
}
