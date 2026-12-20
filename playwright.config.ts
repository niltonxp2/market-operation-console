import { defineConfig, devices } from "@playwright/test"

const port = 4173
// E2E_TARGET=dev runs the suite against the Vite dev server instead.
const dev = process.env.E2E_TARGET === "dev"
// E2E_BASE_URL runs against an already deployed site and starts no local server.
const remote = process.env.E2E_BASE_URL

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: remote ?? `http://localhost:${port}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: remote
    ? undefined
    : {
        // By default, smoke-test the Node/Nitro production output.
        command: dev
          ? `npx vite dev --port ${port} --strictPort`
          : "npm run start",
        env: { PORT: String(port) },
        url: `http://localhost:${port}`,
        reuseExistingServer: !process.env.CI,
      },
})
