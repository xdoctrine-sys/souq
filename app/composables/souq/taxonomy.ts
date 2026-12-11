import type { SouqCategorySchema, SouqTaxonomy } from '~/types/souq'
import { fetchSouqSchema, fetchSouqTaxonomy } from '~/composables/souq/api'

/**
 * The taxonomy of the current server (`/api/v1/souq/taxonomy`), loaded once
 * per page load and shared by every browse page. Client only, like the
 * timelines: `taxonomy` stays `null` until it arrives.
 */
export function useSouqTaxonomy() {
  const { client } = useMasto()
  const taxonomy = shallowRef<SouqTaxonomy | null>(null)
  const error = shallowRef<unknown>()
  const pending = ref(true)

  watch(
    () => [isHydrated.value, currentServer.value] as const,
    async ([hydrated, server]) => {
      if (!hydrated)
        return
      pending.value = true
      error.value = undefined
      try {
        taxonomy.value = await fetchSouqTaxonomy(client.value, server)
      }
      catch (e) {
        error.value = e
      }
      finally {
        pending.value = false
      }
    },
    { immediate: true },
  )

  return { taxonomy, error, pending }
}

/**
 * The effective attribute schema of a category. `unavailable` is true when
 * the server cannot give it (503 while its rules are being fixed): the page
 * then still lists, with the generic filters only.
 */
export function useSouqSchema(category: () => string | undefined) {
  const { client } = useMasto()
  const schema = shallowRef<SouqCategorySchema | null>(null)
  const unavailable = ref(false)
  const pending = ref(true)

  watch(
    () => [isHydrated.value, currentServer.value, category()] as const,
    async ([hydrated, server, code]) => {
      if (!hydrated)
        return
      schema.value = null
      unavailable.value = false
      if (!code) {
        pending.value = false
        return
      }
      pending.value = true
      try {
        const result = await fetchSouqSchema(client.value, server, code)
        if (code === category())
          schema.value = result
      }
      catch {
        if (code === category())
          unavailable.value = true
      }
      finally {
        if (code === category())
          pending.value = false
      }
    },
    { immediate: true },
  )

  return { schema, unavailable, pending }
}

/** A browse page path on the current server (`/markets/motors` -> `/qa.example/markets/motors`). */
export function souqBrowsePath(path: string): string {
  return isHydrated.value && currentServer.value ? `/${currentServer.value}${path}` : path
}

/**
 * The schema of a listing's category, for the labels of its card. Many cards
 * share a category, and `fetchSouqSchema` keeps one request per server and
 * category. Without a masto client (tests) or when the server cannot give the
 * schema, it stays `null` and the card falls back to the codes.
 */
export function useSouqListingSchema(category: () => string | undefined) {
  const masto = tryUseNuxtApp()?.$masto as ReturnType<typeof useMasto> | undefined
  const schema = shallowRef<SouqCategorySchema | null>(null)

  watch(
    () => [isHydrated.value, currentServer.value, category()] as const,
    async ([hydrated, server, code]) => {
      schema.value = null
      if (!hydrated || !code || !server || !masto?.client?.value)
        return
      try {
        const result = await fetchSouqSchema(masto.client.value, server, code)
        if (code === category())
          schema.value = result
      }
      catch {
        // Labels are a nicety: the card keeps the codes.
      }
    },
    { immediate: true },
  )

  return schema
}
