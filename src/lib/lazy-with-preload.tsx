import { use } from "react"
import type { ComponentType } from "react"

type ComponentKeys<TModule> = {
  [K in keyof TModule]: TModule[K] extends ComponentType<any> ? K : never
}[keyof TModule]

type PropsOf<T> = T extends ComponentType<infer TProps> ? TProps : never

export type PreloadableComponent<TProps> = ComponentType<TProps> & {
  /** Starts loading; rejects if the chunk fails to load. */
  preload: () => Promise<unknown>
}

/**
 * Like `React.lazy` for a named export, with two differences:
 *
 * - Once the module has loaded, every render is synchronous. `React.lazy`
 *   suspends on the first render of each component type, which makes the
 *   server stream the Suspense fallback on its first request.
 * - `preload()` starts fetching the chunk early (e.g. on intent or before a
 *   server render). A failed load is forgotten, so a remount such as
 *   SectionBoundary's Retry fetches the chunk again.
 */
export function lazyWithPreload<TModule, TKey extends ComponentKeys<TModule>>(
  load: () => Promise<TModule>,
  exportName: TKey
): PreloadableComponent<PropsOf<TModule[TKey]>> {
  type Props = PropsOf<TModule[TKey]>
  let loaded: ComponentType<Props> | undefined
  let pending: Promise<ComponentType<Props>> | undefined
  const loadOnce = () =>
    (pending ??= load().then(
      (module) => (loaded = module[exportName] as ComponentType<Props>),
      (error: unknown) => {
        pending = undefined
        throw error
      }
    ))
  function Preloadable(props: Props) {
    // Suspends (in the client: keeps the server HTML) until the chunk loads.
    const Component = loaded ?? use(loadOnce())
    return <Component {...(props as Props & object)} />
  }
  return Object.assign(Preloadable, { preload: loadOnce })
}
