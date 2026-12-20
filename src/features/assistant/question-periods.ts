import type { Period } from "@/market-data/dataset"

/**
 * The calendar months a question refers to, one entry per date mention.
 * Month names without a year and relative phrases resolve against `anchor`,
 * the dataset's latest month, never the wall clock.
 */
export function questionPeriods(
  question: string,
  anchor: Period
): Array<Array<Period>> {
  const [anchorYear, anchorMonth] = anchor.split("-").map(Number)
  let text = question.toLowerCase()
  const mentions: Array<Array<Period>> = []

  const take = (
    pattern: RegExp,
    resolve: (match: RegExpExecArray) => Array<Period> | undefined
  ) => {
    text = text.replace(pattern, (...args: Array<unknown>) => {
      const match = args.slice(0, -2) as unknown as RegExpExecArray
      const periods = resolve(match)
      if (!periods) return match[0]
      mentions.push(periods)
      return " ".repeat(match[0].length)
    })
  }

  take(/\b((?:19|20)\d{2})-(0[1-9]|1[0-2])(?:-\d{2})?\b/g, (m) => [
    period(Number(m[1]), Number(m[2])),
  ])
  take(/\bq([1-4])(?:\s+(?:of\s+)?((?:19|20)\d{2}))?\b/g, (m) =>
    quarter(m[2] ? Number(m[2]) : anchorYear, Number(m[1]))
  )
  take(/\b((?:19|20)\d{2})\s+q([1-4])\b/g, (m) =>
    quarter(Number(m[1]), Number(m[2]))
  )
  take(
    new RegExp(
      `(\\w+\\s+)?\\b(${MONTH_PATTERN})\\b(?:\\s+((?:19|20)\\d{2})\\b)?`,
      "g"
    ),
    (m) => {
      const month = monthNumber(m[2])
      const year = m[3] ? Number(m[3]) : undefined
      // "may" is usually a verb unless a year or preposition marks it as a month.
      if (
        month === 5 &&
        !year &&
        !MAY_PREPOSITIONS.has((m.at(1) ?? "").trim())
      ) {
        return undefined
      }
      return [
        period(
          year ?? (month <= anchorMonth ? anchorYear : anchorYear - 1),
          month
        ),
      ]
    }
  )
  take(/\b(this|current|last|previous|next)\s+quarter\b/g, (m) => {
    const current = Math.ceil(anchorMonth / 3)
    const offset =
      m[1] === "next" ? 1 : m[1] === "this" || m[1] === "current" ? 0 : -1
    const index = anchorYear * 4 + current - 1 + offset
    return quarter(Math.floor(index / 4), (index % 4) + 1)
  })
  take(/\bnext\s+(year|month)\b/g, (m) =>
    m[1] === "year"
      ? months(anchorYear + 1)
      : [
          anchorMonth === 12
            ? period(anchorYear + 1, 1)
            : period(anchorYear, anchorMonth + 1),
        ]
  )
  take(/\b((?:19|20)\d{2})\b/g, (m) => months(Number(m[1])))

  return mentions
}

const MONTHS = [
  ["january", "jan"],
  ["february", "feb"],
  ["march", "mar"],
  ["april", "apr"],
  ["may"],
  ["june", "jun"],
  ["july", "jul"],
  ["august", "aug"],
  ["september", "sept", "sep"],
  ["october", "oct"],
  ["november", "nov"],
  ["december", "dec"],
]

const MONTH_PATTERN = MONTHS.flat().join("|")

const MAY_PREPOSITIONS = new Set([
  "in",
  "for",
  "of",
  "since",
  "during",
  "through",
  "until",
  "by",
  "from",
  "to",
  "between",
  "and",
  "before",
  "after",
  "early",
  "late",
  "mid",
])

function monthNumber(name: string): number {
  return MONTHS.findIndex((names) => names.includes(name)) + 1
}

function period(year: number, month: number): Period {
  return `${year}-${String(month).padStart(2, "0")}`
}

function quarter(year: number, index: number): Array<Period> {
  return [1, 2, 3].map((offset) => period(year, (index - 1) * 3 + offset))
}

function months(year: number): Array<Period> {
  return Array.from({ length: 12 }, (_, index) => period(year, index + 1))
}
