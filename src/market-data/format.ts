import type { Period } from "./dataset"

const FALLBACK_LOCALE = "en-US"

/** Picks the first supported locale from an Accept-Language header. */
export function resolveLocale(acceptLanguage: string | undefined): string {
  const requested = (acceptLanguage ?? "")
    .split(",")
    .map((part) => part.split(";")[0].trim())
    .filter((tag) => tag !== "" && tag !== "*")
  for (const tag of requested) {
    try {
      const [supported] = Intl.NumberFormat.supportedLocalesOf(tag)
      if (supported) return supported
    } catch {
      // Malformed language tags are skipped rather than failing the request.
    }
  }
  return FALLBACK_LOCALE
}

export function formatCurrency(
  amount: number,
  options: { currency: string; locale: string; compact?: boolean }
): string {
  return new Intl.NumberFormat(options.locale, {
    style: "currency",
    currency: options.currency,
    currencyDisplay: "code",
    notation: options.compact ? "compact" : "standard",
    // An explicit minimum keeps server (Node) and browser ICU output identical for hydration.
    minimumFractionDigits: 0,
    maximumFractionDigits: options.compact ? 1 : 0,
  }).format(amount)
}

export function formatNumber(
  value: number,
  locale: string,
  options: { compact?: boolean } = {}
): string {
  return new Intl.NumberFormat(locale, {
    notation: options.compact ? "compact" : "standard",
    minimumFractionDigits: 0,
    maximumFractionDigits: options.compact ? 1 : 0,
  }).format(value)
}

function formatPeriod(
  period: Period,
  locale: string,
  options: Intl.DateTimeFormatOptions
): string {
  const [year, month] = period.split("-").map(Number)
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)))
}

/** Formats a YYYY-MM period in UTC so the label never shifts with the viewer's time zone. */
export function formatMonth(period: Period, locale: string): string {
  return formatPeriod(period, locale, { month: "long", year: "numeric" })
}

export function formatShortMonth(period: Period, locale: string): string {
  return formatPeriod(period, locale, { month: "short", year: "2-digit" })
}

/** Formats a ratio (0.073 → "7.3%"); `signed` adds an explicit + or − sign. */
export function formatPercent(
  ratio: number,
  options: { locale: string; signed?: boolean; fractionDigits?: number }
): string {
  const digits = options.fractionDigits ?? 1
  return new Intl.NumberFormat(options.locale, {
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: options.signed ? "exceptZero" : "auto",
  }).format(ratio)
}
