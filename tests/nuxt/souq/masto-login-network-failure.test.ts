import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * M-03 — `mastoLogin` refetches the instance info in the background on login. The
 * promise chain ended with `.then(...)` and no terminal `.catch()`, so a network
 * failure (offline, DNS error, 5xx) escaped as an unhandled rejection: a console error
 * in production, and a failed test run in the `nuxt` environment
 * (`ENOTFOUND m.webtoo.ls`, one rejection per test file).
 *
 * This asserts the refetch failure is handled instead of floating.
 */
describe('mastoLogin background instance refetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('handles a failed instance refetch without an unhandled rejection', async () => {
    const rejections: unknown[] = []
    const onRejection = (reason: unknown) => rejections.push(reason)
    process.on('unhandledRejection', onRejection)

    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))))

    try {
      const { createMasto, mastoLogin } = await import('~/composables/masto/masto')
      const masto = createMasto()
      const instance = mastoLogin(masto, { server: 'unreachable.invalid', token: undefined })

      // The login stays usable with the cached/empty instance...
      expect(instance).toBeDefined()

      // ...and the background rejection is handled, not left floating.
      await new Promise(resolve => setTimeout(resolve, 50))
      expect(rejections).toEqual([])
    }
    finally {
      process.off('unhandledRejection', onRejection)
    }
  })
})
