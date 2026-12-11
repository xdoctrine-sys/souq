import type { SouqCacheStorage, SouqTaxonomyLoaders } from '../../../app/composables/souq/taxonomy-cache'
import type { SouqCategorySchema, SouqTaxonomy } from '../../../app/types/souq'
import { describe, expect, it, vi } from 'vitest'
import {
  SOUQ_CACHE_FORMAT,
  SOUQ_TAXONOMY_RECHECK_MS,
  souqSchemasKey,
  SouqServerTaxonomy,
  souqTaxonomyKey,
} from '../../../app/composables/souq/taxonomy-cache'

const SERVER = 'suq.test'

function taxonomy(version: number): SouqTaxonomy {
  return { taxonomyVersion: version, markets: [], categories: [], locations: [] }
}

function schema(code: string, version: number): SouqCategorySchema {
  return { category: { code, nameEn: code, nameAr: code, path: [code] }, taxonomyVersion: version, attributes: [] }
}

function memoryStorage(initial: Record<string, unknown> = {}) {
  const data = new Map<string, unknown>(Object.entries(initial))
  const storage: SouqCacheStorage = {
    get: async <T>(key: string) => structuredClone(data.get(key)) as T | undefined,
    set: async (key, value) => {
      data.set(key, structuredClone(value))
    },
    del: async (key) => {
      data.delete(key)
    },
  }
  return { data, storage }
}

function serverAt(version: { current: number }) {
  const loaders = {
    taxonomy: vi.fn(async () => taxonomy(version.current)),
    schema: vi.fn(async (code: string) => schema(code, version.current)),
  } satisfies SouqTaxonomyLoaders
  return loaders
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0))

describe('souq taxonomy cache', () => {
  it('fetches the taxonomy once and stores it', async () => {
    const { data, storage } = memoryStorage()
    const loaders = serverAt({ current: 3 })
    const cache = new SouqServerTaxonomy(SERVER, storage)

    const [a, b] = await Promise.all([cache.load(loaders), cache.load(loaders)])

    expect(a).toBe(b)
    expect(a.taxonomyVersion).toBe(3)
    expect(loaders.taxonomy).toHaveBeenCalledTimes(1)
    expect(data.get(souqTaxonomyKey(SERVER))).toEqual({ format: SOUQ_CACHE_FORMAT, taxonomy: taxonomy(3) })
  })

  it('answers from storage at once on a new page load, then checks in the background', async () => {
    const { storage } = memoryStorage({ [souqTaxonomyKey(SERVER)]: { format: SOUQ_CACHE_FORMAT, taxonomy: taxonomy(3) } })
    const version = { current: 3 }
    const loaders = serverAt(version)
    let resolveNetwork!: (value: SouqTaxonomy) => void
    loaders.taxonomy.mockImplementationOnce(() => new Promise(resolve => resolveNetwork = resolve))
    const cache = new SouqServerTaxonomy(SERVER, storage)

    const shown = await cache.load(loaders)

    expect(shown.taxonomyVersion).toBe(3)
    expect(loaders.taxonomy).toHaveBeenCalledTimes(1)
    resolveNetwork(taxonomy(3))
    await flush()
    // Same version: the shown object is kept, nothing re-renders.
    expect(cache.taxonomy.value).toBe(shown)
  })

  it('replaces the taxonomy and drops the schemas when the background check finds a new version', async () => {
    const { data, storage } = memoryStorage({
      [souqTaxonomyKey(SERVER)]: { format: SOUQ_CACHE_FORMAT, taxonomy: taxonomy(3) },
      [souqSchemasKey(SERVER)]: { format: SOUQ_CACHE_FORMAT, taxonomyVersion: 3, schemas: { cars: schema('cars', 3) } },
    })
    const loaders = serverAt({ current: 4 })
    const cache = new SouqServerTaxonomy(SERVER, storage)

    expect((await cache.load(loaders)).taxonomyVersion).toBe(3)
    await flush()

    expect(cache.taxonomy.value?.taxonomyVersion).toBe(4)
    expect(data.has(souqSchemasKey(SERVER))).toBe(false)
    expect((data.get(souqTaxonomyKey(SERVER)) as { taxonomy: SouqTaxonomy }).taxonomy.taxonomyVersion).toBe(4)
    expect((await cache.schema('cars', loaders)).taxonomyVersion).toBe(4)
    expect(loaders.schema).toHaveBeenCalledTimes(1)
  })

  it('checks again only after the recheck delay', async () => {
    let now = 0
    const { storage } = memoryStorage()
    const loaders = serverAt({ current: 3 })
    const cache = new SouqServerTaxonomy(SERVER, storage, () => now)

    await cache.load(loaders)
    now = SOUQ_TAXONOMY_RECHECK_MS - 1
    await cache.load(loaders)
    expect(loaders.taxonomy).toHaveBeenCalledTimes(1)

    now = SOUQ_TAXONOMY_RECHECK_MS
    await cache.load(loaders)
    expect(loaders.taxonomy).toHaveBeenCalledTimes(2)
  })

  it('ignores a record of another format', async () => {
    const { storage } = memoryStorage({ [souqTaxonomyKey(SERVER)]: { format: SOUQ_CACHE_FORMAT + 1, taxonomy: taxonomy(3) } })
    const cache = new SouqServerTaxonomy(SERVER, storage)

    await cache.restore()
    expect(cache.taxonomy.value).toBeNull()
  })

  it('still works when the storage fails', async () => {
    const storage: SouqCacheStorage = {
      get: () => Promise.reject(new Error('no IndexedDB')),
      set: () => Promise.reject(new Error('quota')),
      del: () => Promise.reject(new Error('no IndexedDB')),
    }
    const loaders = serverAt({ current: 3 })
    const cache = new SouqServerTaxonomy(SERVER, storage)

    expect((await cache.load(loaders)).taxonomyVersion).toBe(3)
    expect((await cache.schema('cars', loaders)).category.code).toBe('cars')
  })

  it('rejects when nothing is cached and the request fails, and retries next time', async () => {
    const { storage } = memoryStorage()
    const loaders = serverAt({ current: 3 })
    loaders.taxonomy.mockRejectedValueOnce(new Error('offline'))
    const cache = new SouqServerTaxonomy(SERVER, storage)

    await expect(cache.load(loaders)).rejects.toThrow('offline')
    expect((await cache.load(loaders)).taxonomyVersion).toBe(3)
  })

  it('keeps schemas across page loads while the version holds', async () => {
    const { storage } = memoryStorage()
    const loaders = serverAt({ current: 3 })
    const first = new SouqServerTaxonomy(SERVER, storage)
    await first.load(loaders)
    await Promise.all([first.schema('cars', loaders), first.schema('cars', loaders)])
    await first.schema('cars', loaders)
    expect(loaders.schema).toHaveBeenCalledTimes(1)
    await flush()

    const second = new SouqServerTaxonomy(SERVER, storage)
    expect((await second.schema('cars', loaders)).taxonomyVersion).toBe(3)
    expect(loaders.schema).toHaveBeenCalledTimes(1)
  })

  it('does not keep a failed schema request', async () => {
    const { storage } = memoryStorage()
    const loaders = serverAt({ current: 3 })
    loaders.schema.mockRejectedValueOnce({ statusCode: 503 })
    const cache = new SouqServerTaxonomy(SERVER, storage)

    await expect(cache.schema('cars', loaders)).rejects.toEqual({ statusCode: 503 })
    await flush()
    expect((await cache.schema('cars', loaders)).category.code).toBe('cars')
    expect(loaders.schema).toHaveBeenCalledTimes(2)
  })

  it('reacts to a newer version seen on a listing: one check, schemas dropped', async () => {
    const version = { current: 3 }
    const { storage } = memoryStorage()
    const loaders = serverAt(version)
    const cache = new SouqServerTaxonomy(SERVER, storage)
    await cache.load(loaders)
    await cache.schema('cars', loaders)

    version.current = 4
    await cache.observe(4, loaders)
    await cache.observe(4, loaders)
    await flush()

    expect(loaders.taxonomy).toHaveBeenCalledTimes(2)
    expect(cache.taxonomy.value?.taxonomyVersion).toBe(4)
    expect((await cache.schema('cars', loaders)).taxonomyVersion).toBe(4)
    expect(loaders.schema).toHaveBeenCalledTimes(2)
  })

  it('does nothing for the version it already has', async () => {
    const { storage } = memoryStorage()
    const loaders = serverAt({ current: 3 })
    const cache = new SouqServerTaxonomy(SERVER, storage)
    await cache.load(loaders)
    await cache.schema('cars', loaders)

    await cache.observe(3, loaders)
    await cache.observe(undefined, loaders)
    await cache.schema('cars', loaders)

    expect(loaders.taxonomy).toHaveBeenCalledTimes(1)
    expect(loaders.schema).toHaveBeenCalledTimes(1)
  })

  it('treats a lower version (server reset) as a change too', async () => {
    const version = { current: 5 }
    const { storage } = memoryStorage()
    const loaders = serverAt(version)
    const cache = new SouqServerTaxonomy(SERVER, storage)
    await cache.load(loaders)

    version.current = 1
    await cache.observe(1, loaders)
    await flush()

    expect(cache.taxonomy.value?.taxonomyVersion).toBe(1)
  })

  it('a schema of a newer version checks the taxonomy and is not kept under the old one', async () => {
    const version = { current: 3 }
    const { data, storage } = memoryStorage()
    const loaders = serverAt(version)
    const cache = new SouqServerTaxonomy(SERVER, storage)
    await cache.load(loaders)

    version.current = 4
    expect((await cache.schema('cars', loaders)).taxonomyVersion).toBe(4)
    await flush()

    expect(cache.taxonomy.value?.taxonomyVersion).toBe(4)
    expect(loaders.taxonomy).toHaveBeenCalledTimes(2)
    // Fetched again under the new version, then kept.
    await cache.schema('cars', loaders)
    await flush()
    expect((data.get(souqSchemasKey(SERVER)) as { taxonomyVersion: number }).taxonomyVersion).toBe(4)
  })

  it('without a cached taxonomy, a listing of another version only drops the schemas', async () => {
    const { storage } = memoryStorage({
      [souqSchemasKey(SERVER)]: { format: SOUQ_CACHE_FORMAT, taxonomyVersion: 3, schemas: { cars: schema('cars', 3) } },
    })
    const loaders = serverAt({ current: 4 })
    const cache = new SouqServerTaxonomy(SERVER, storage)

    await cache.observe(4, loaders)

    expect(loaders.taxonomy).not.toHaveBeenCalled()
    expect((await cache.schema('cars', loaders)).taxonomyVersion).toBe(4)
  })
})
