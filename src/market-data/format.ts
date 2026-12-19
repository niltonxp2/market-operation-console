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
    maximumFractionDigits: options.compact ? 1 : 0,
  }).format(amount)
}

/** Formats a YYYY-MM period in UTC so the label never shifts with the viewer's time zone. */
export function formatMonth(period: Period, locale: string): string {
  const [year, month] = period.split("-").map(Number)
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)))
}

export function formatShortMonth(period: Period, locale: string): string {
  const [year, month] = period.split("-").map(Number)
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)))
}

/** Formats a ratio (0.073 → "7.3%"); `signed` adds an explicit + or − sign. */
export function formatPercent(
  ratio: number,
  options: { locale: string; signed?: boolean }
): string {
  return new Intl.NumberFormat(options.locale, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: options.signed ? "exceptZero" : "auto",
  }).format(ratio)
}
