import { createFileRoute } from "@tanstack/react-router"

// Stub sink for client telemetry beacons: acknowledges without reading or
// storing the body. A real deployment points the reporter at Sentry or an
// OpenTelemetry collector instead.
export const Route = createFileRoute("/api/telemetry")({
  server: {
    handlers: {
      POST: () => new Response(null, { status: 204 }),
    },
  },
})
