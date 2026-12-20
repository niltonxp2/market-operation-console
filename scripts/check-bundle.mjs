// Compares the built client JavaScript in .output/public/assets against the
// budget documented in README.md ("Performance budget"). Run after `npm run build`.
import { readFileSync, readdirSync, existsSync } from "node:fs"
import { join } from "node:path"
import { brotliCompressSync, gzipSync } from "node:zlib"

const ASSETS = new URL("../.output/public/assets/", import.meta.url).pathname
const SERVER = new URL("../.output/server/", import.meta.url).pathname

// Gzip budgets in KB (1 KB = 1000 bytes), matching Vite's build report.
const BUDGET = {
  // What a first visit preloads: the root entry and the console route, plus
  // their static imports. Lazily loaded sections are excluded.
  initial: 250,
  // Largest single chunk, lazily loaded or not.
  chunk: 150,
  // Every client chunk combined.
  total: 450,
}

if (!existsSync(ASSETS)) {
  console.error(`No build output at ${ASSETS}. Run \`npm run build\` first.`)
  process.exit(1)
}

const files = readdirSync(ASSETS).filter((name) => name.endsWith(".js"))
const chunks = new Map(
  files.map((name) => {
    const source = readFileSync(join(ASSETS, name))
    return [
      name,
      {
        name,
        source: source.toString("utf8"),
        raw: source.length,
        gzip: gzipSync(source, { level: 9 }).length,
        brotli: brotliCompressSync(source).length,
      },
    ]
  })
)

function staticImports(chunk) {
  // Minified static imports: `import{a as b}from"./x.js"` or `import"./x.js"`.
  // Lazy chunks are referenced as import(`./x.js`) and are not followed.
  return [...chunk.source.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)].map(
    (match) => match[1]
  )
}

// TanStack Start preloads these on a first visit: the root entry plus the
// console route ("/"), the app's only page.
const manifestFile = readdirSync(SERVER).find((name) =>
  name.startsWith("_tanstack-start-manifest")
)
if (!manifestFile) {
  console.error(`No TanStack Start manifest in ${SERVER}.`)
  process.exit(1)
}
const manifest = readFileSync(join(SERVER, manifestFile), "utf8")
const preloaded = [...manifest.matchAll(/"\/assets\/([^"]+\.js)"/g)].map(
  (match) => match[1]
)

const initial = new Set()
const queue = [...preloaded]
while (queue.length) {
  const name = queue.pop()
  if (initial.has(name) || !chunks.has(name)) continue
  initial.add(name)
  queue.push(...staticImports(chunks.get(name)))
}

const kb = (bytes) => (bytes / 1000).toFixed(1).padStart(7)
const sum = (names, key) =>
  [...names].reduce((total, name) => total + chunks.get(name)[key], 0)

console.log("chunk".padEnd(44), "    raw", "   gzip", " brotli", " load")
for (const chunk of [...chunks.values()].sort((a, b) => b.raw - a.raw)) {
  console.log(
    chunk.name.padEnd(44),
    kb(chunk.raw),
    kb(chunk.gzip),
    kb(chunk.brotli),
    initial.has(chunk.name) ? " initial" : " lazy"
  )
}
const all = [...chunks.keys()]
console.log(
  "initial".padEnd(44),
  kb(sum(initial, "raw")),
  kb(sum(initial, "gzip")),
  kb(sum(initial, "brotli"))
)
console.log(
  "total".padEnd(44),
  kb(sum(all, "raw")),
  kb(sum(all, "gzip")),
  kb(sum(all, "brotli"))
)

const failures = []
const initialGzip = sum(initial, "gzip") / 1000
if (initialGzip > BUDGET.initial) {
  failures.push(
    `initial load ${initialGzip.toFixed(1)} KB gzip > ${BUDGET.initial} KB`
  )
}
const totalGzip = sum(all, "gzip") / 1000
if (totalGzip > BUDGET.total) {
  failures.push(`total ${totalGzip.toFixed(1)} KB gzip > ${BUDGET.total} KB`)
}
for (const chunk of chunks.values()) {
  if (chunk.gzip / 1000 > BUDGET.chunk) {
    failures.push(
      `${chunk.name} ${(chunk.gzip / 1000).toFixed(1)} KB gzip > ${BUDGET.chunk} KB`
    )
  }
}

if (failures.length) {
  // stdout, so the report and its verdict stay in order.
  console.log("\nBundle budget exceeded:")
  for (const failure of failures) console.log(`  - ${failure}`)
  process.exit(1)
}
console.log(
  `\nWithin budget (gzip): initial ≤ ${BUDGET.initial} KB, any chunk ≤ ${BUDGET.chunk} KB, total ≤ ${BUDGET.total} KB.`
)
