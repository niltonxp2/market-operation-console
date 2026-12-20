// Verifies WCAG contrast for the light theme's token pairs declared in src/styles.css.
import { readFileSync } from "node:fs"

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8")
const root = css.match(/:root\s*{([^}]*)}/)?.[1]
if (!root) throw new Error("No :root block found in src/styles.css")

const tokens = new Map(
  [...root.matchAll(/--([\w-]+):\s*oklch\(([^)]+)\)/g)].map(
    ([, name, value]) => {
      const [l, c, h] = value.split("/")[0].trim().split(/\s+/).map(Number)
      return [name, { l, c, h }]
    }
  )
)

function luminance({ l, c, h }) {
  const hr = (h * Math.PI) / 180
  const a = c * Math.cos(hr)
  const b = c * Math.sin(hr)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ].map((channel) => Math.min(1, Math.max(0, channel)))
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

function ratio(first, second) {
  const [hi, lo] = [
    luminance(tokens.get(first)),
    luminance(tokens.get(second)),
  ].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const checks = []
for (const name of tokens.keys()) {
  if (
    name.endsWith("-foreground") &&
    tokens.has(name.replace(/-foreground$/, ""))
  ) {
    checks.push([name.replace(/-foreground$/, ""), name, 4.5])
  }
}
checks.push(["background", "foreground", 4.5])
const textOnSurfaces = [
  "muted-foreground",
  ...[...tokens.keys()].filter((n) =>
    /^(status|variance|alert-match|source-anomaly|interpretation)-.*foreground$|^(interpretation)-foreground$/.test(
      n
    )
  ),
]
for (const text of textOnSurfaces) {
  checks.push(["background", text, 4.5], ["card", text, 4.5])
}
for (const name of tokens.keys()) {
  if (/^chart-\d+$/.test(name))
    checks.push(["background", name, 3], ["card", name, 3])
}
checks.push(["interpretation", "interpretation-border", 3])
// Covered countries' outline must stand out on every map fill, including non-covered neighbours.
for (const name of tokens.keys()) {
  if (
    /^map-(sequential|diverging)-|^map-(outside-scope|no-coverage)$/.test(name)
  )
    checks.push([name, "map-covered-stroke", 3])
}

let failed = 0
for (const [surface, foreground, minimum] of checks) {
  const value = ratio(surface, foreground)
  const ok = value >= minimum
  if (!ok) failed++
  console.log(
    `${ok ? "ok  " : "FAIL"} ${foreground} on ${surface}: ${value.toFixed(2)} (min ${minimum})`
  )
}
if (failed) {
  console.error(`${failed} contrast check(s) failed`)
  process.exit(1)
}
