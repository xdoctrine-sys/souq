import type { mastodon } from 'masto'
import type { SouqCacheStorage, SouqTaxonomyLoaders } from '~/composables/souq/taxonomy-cache'
import type { SouqCategorySchema } from '~/types/souq'
import { fetchSouqSchema, fetchSouqTaxonomy } from '~/composables/souq/api'
import { SouqServerTaxonomy } from '~/composables/souq/taxonomy-cache'
import { del, get, set } from '~/utils/elk-idb'

const idbStorage: SouqCacheStorage = { get, set, del }

// One cache per server, shared by every page and card of the page load.
const servers = new Map<string, SouqServerTaxonomy>()

export function souqServerTaxonomy(server: string): SouqServerTaxonomy {
  let entry = servers.get(server)
  if (!entry) {
    entry = new SouqServerTaxonomy(server, idbStorage)
    servers.set(server, entry)
  }
  return entry
}

function loaders(client: mastodon.rest.Client): SouqTaxonomyLoaders {
  return {
    taxonomy: () => fetchSouqTaxonomy(client),
    schema: category => fetchSouqSchema(client, category),
  }
}

/**
 * The taxonomy of the current server (`/api/v1/souq/taxonomy`), shared by
 * every browse page and the publication form. It comes from the client cache
 * at once when an earlier visit stored it, and is replaced when the server's
 * `taxonomy_version` changes (see `taxonomy-cache.ts`). Client only, like the
 * timelines: `taxonomy` stays `null` until it arrives.
 */
export function useSouqTaxonomy() {
  const { client } = useMasto()
  const entry = shallowRef<SouqServerTaxonomy>()
  const taxonomy = computed(() => entry.value?.taxonomy.value ?? null)
  const error = shallowRef<unknown>()
  const pending = ref(true)

  watch(
    () => [isHydrated.value, currentServer.value] as const,
    async ([hydrated, server]) => {
      if (!hydrated)
        return
      const current = souqServerTaxonomy(server)
      entry.value = current
      error.value = undefined
      pending.value = !current.taxonomy.value
      try {
        await current.load(loaders(client.value))
      }
      catch (e) {
        if (entry.value === current)
          error.value = e
      }
      finally {
        if (entry.value === current)
          pending.value = false
      }
    },
    { immediate: true },
  )

  return { taxonomy, error, pending }
}

/**
 * The effective attribute schema of a category, from the client cache when
 * its version is current. `unavailable` is true when the server cannot give
 * it (503 while its rules are being fixed): the page then still lists, with
 * the generic filters only.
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
        const result = await souqServerTaxonomy(server).schema(code, loaders(client.value))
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
 * share a category and read it from the client cache. The listing's
 * `taxonomyVersion` (the server's current one) also tells the cache when it
 * is stale. Without a masto client (tests) or when the server cannot give the
 * schema, it stays `null` and the card falls back to the codes.
 */
export function useSouqListingSchema(category: () => string | undefined, taxonomyVersion: () => number | undefined = () => undefined) {
  const masto = tryUseNuxtApp()?.$masto as ReturnType<typeof useMasto> | undefined
  const schema = shallowRef<SouqCategorySchema | null>(null)

  watch(
    () => [isHydrated.value, currentServer.value, category(), taxonomyVersion()] as const,
    async ([hydrated, server, code, version]) => {
      schema.value = null
      if (!hydrated || !server || !masto?.client?.value)
        return
      const cache = souqServerTaxonomy(server)
      const load = loaders(masto.client.value)
      try {
        await cache.observe(version, load)
        if (!code)
          return
        const result = await cache.schema(code, load)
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
