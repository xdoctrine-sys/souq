import { afterAll, vi } from 'vitest'

// The `nuxt` environment boots the whole app for every test file. During that boot the
// client plugin `0.setup-users.ts` logs in to `publicServer` (the runtime
// `defaultServer`, `m.webtoo.ls`) and `mastoLogin` refetches the instance info in the
// background. That made the suite depend on a live external instance: with DNS/network
// down the unawaited request rejected and Vitest failed the run with unhandled
// rejections (`ENOTFOUND m.webtoo.ls`).
//
// The suite must be hermetic: no test reaches the public internet. We keep `fetch` for
// local addresses (so a future test server still works) and reject anything external
// with the same `TypeError: fetch failed` a DNS failure produces. This keeps the error
// path exercised — the app must handle it — instead of hiding it behind a mock.
const realFetch = globalThis.fetch.bind(globalThis)
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])
globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const raw = typeof input === 'string' || input instanceof URL ? String(input) : input.url
  let host: string | undefined
  try {
    host = new URL(raw, 'http://localhost').hostname
  }
  catch {
    host = undefined
  }
  if (host === undefined || LOCAL_HOSTS.has(host))
    return realFetch(input, init)

  return Promise.reject(new TypeError('fetch failed'))
}) as typeof fetch

// The `nuxt` test environment boots the whole app for every test file. During that
// boot the initial route (`/`) goes through the `auth` middleware, which defers its
// redirect (`onHydrated(() => handleAuth(to))`) and therefore starts a second
// navigation to `/{server}/public/local` that is *not* awaited by the boot promise.
// That navigation keeps lazy-loading the route component chain
// (`TimelinePublicLocal` -> ... -> `StatusContent`) while the tests run. If one of
// those imports is still in flight when the file ends, Vitest tears the environment
// down mid-import and reports an `EnvironmentTeardownError` unhandled rejection (the
// reported entry module changes from run to run).
//
// Nuxt's router plugin keeps `_processingMiddleware` defined while a navigation is
// being processed and clears it in its `afterEach`, so draining the pending imports
// until that flag is cleared waits for the real navigation/import promises instead of
// an arbitrary delay. No assertion is relaxed, no error is filtered and no test is
// skipped: this only makes the environment teardown happen after the app is idle.
afterAll(async () => {
  const { useNuxtApp } = await import('#imports')
  const nuxtApp = useNuxtApp() as { _processingMiddleware?: unknown }
  do {
    await vi.dynamicImportSettled()
  } while (nuxtApp._processingMiddleware !== undefined)
})

// We have TypeError: AbortSignal.timeout is not a function when running tests against masto.js v6
if (!AbortSignal.timeout) {
  AbortSignal.timeout = (ms) => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(new DOMException('TimeoutError')), ms)
    return controller.signal
  }
}
