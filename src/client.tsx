import { StrictMode, startTransition } from "react"
import { hydrateRoot } from "react-dom/client"
import { StartClient } from "@tanstack/react-start/client"

// TanStack Start's default client entry, except that it first loads the
// dashboard's lazily loaded sections the server rendered, in parallel with
// the router's own route chunks.
void import("@/features/dashboard/lazy-sections")
  .then(({ loadSectionsFor }) => loadSectionsFor(window.location.search))
  .catch(() => {
    // Hydrate anyway; a section that failed to load retries when it renders.
  })
  .finally(() => {
    startTransition(() => {
      hydrateRoot(
        document,
        <StrictMode>
          <StartClient />
        </StrictMode>
      )
    })
  })
