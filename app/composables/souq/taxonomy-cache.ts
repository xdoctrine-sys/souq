import type { ShallowRef } from 'vue'
import type { SouqCategorySchema, SouqTaxonomy } from '~/types/souq'
import { shallowRef, toRaw } from 'vue'

/*
 * Client cache of the SUQ taxonomy (`/api/v1/souq/taxonomy`) and of the
 * category schemas (`/api/v1/souq/categories/:code/schema`), one per server.
 *
 * Both are kept in IndexedDB, so a page load shows the markets, the categories,
 * the filters and the publication form at once, without waiting for the
 * network. The server's `taxonomy_version` decides when they are stale:
 *
 * - the taxonomy is checked once in the background on its first use in a page
 *   load, then at most every `SOUQ_TAXONOMY_RECHECK_MS` (the server answers 304
 *   to the browser while its ETag, built on the version, is unchanged);
 * - every listing and every schema the server sends carries the current
 *   version: a different one checks the taxonomy again at once and drops the
 *   schemas of the old version.
 *
 * The store survives a server reset that lowers the version: any version that
 * differs from the cached one counts as a change.
 */

/** Bump when the shape of what is stored changes: older records are ignored. */
export const SOUQ_CACHE_FORMAT = 1

/** How long a checked taxonomy is used before it is checked again in the background. */
export const SOUQ_TAXONOMY_RECHECK_MS = 5 * 60 * 1000

export interface SouqCacheStorage {
  get: <T>(key: string) => Promise<T | undefined>
  set: (key: string, value: unknown) => Promise<void>
  del: (key: string) => Promise<void>
}

export interface SouqTaxonomyLoaders {
  taxonomy: () => Promise<SouqTaxonomy>
  schema: (category: string) => Promise<SouqCategorySchema>
}

interface StoredTaxonomy {
  format: number
  taxonomy: SouqTaxonomy
}

interface StoredSchemas {
  format: number
  taxonomyVersion: number
  schemas: Record<string, SouqCategorySchema>
}

export function souqTaxonomyKey(server: string) {
  return `souq-taxonomy:${server}`
}

export function souqSchemasKey(server: string) {
  return `souq-schemas:${server}`
}

export class SouqServerTaxonomy {
  /** The cached taxonomy, replaced (never mutated) when a new version arrives. */
  readonly taxonomy: ShallowRef<SouqTaxonomy | null> = shallowRef(null)

  private restoring?: Promise<void>
  private checking?: Promise<SouqTaxonomy>
  private checkedAt = Number.NEGATIVE_INFINITY
  /** Versions seen on listings or schemas that already led to a check. */
  private readonly checkedVersions = new Set<number>()

  private schemasVersion: number | undefined
  private readonly schemas = new Map<string, SouqCategorySchema>()
  private readonly schemaRequests = new Map<string, Promise<SouqCategorySchema>>()

  constructor(
    readonly server: string,
    private readonly storage: SouqCacheStorage,
    private readonly now: () => number = Date.now,
  ) {}

  get version(): number | undefined {
    return this.taxonomy.value?.taxonomyVersion
  }

  /** Reads what an earlier page load stored, once. A storage failure counts as an empty cache. */
  restore(): Promise<void> {
    this.restoring ??= this.readStorage()
    return this.restoring
  }

  /**
   * The taxonomy: the cached one at once when there is one (and a background
   * check when it is due), otherwise the network's. Rejects only when nothing
   * is cached and the request fails.
   */
  async load(loaders: SouqTaxonomyLoaders): Promise<SouqTaxonomy> {
    await this.restore()
    const cached = this.taxonomy.value
    if (!cached)
      return this.check(loaders)

    if (this.now() - this.checkedAt >= SOUQ_TAXONOMY_RECHECK_MS)
      this.check(loaders).catch(() => {})
    return cached
  }

  /** Asks the server for the taxonomy now (one request at a time) and keeps it if its version changed. */
  check(loaders: SouqTaxonomyLoaders): Promise<SouqTaxonomy> {
    this.checking ??= loaders.taxonomy()
      .then((fresh) => {
        this.checkedAt = this.now()
        this.checkedVersions.add(fresh.taxonomyVersion)
        return this.accept(fresh)
      })
      .finally(() => {
        this.checking = undefined
      })
    return this.checking
  }

  /**
   * A version the server sent with a listing or a schema. When it is not the
   * cached one, the schemas of the old version are dropped and the taxonomy
   * is checked again (once per version, so a listing rendered many times
   * costs one request). Resolves once the old schemas are dropped, without
   * waiting for the check.
   */
  async observe(version: number | undefined, loaders: SouqTaxonomyLoaders): Promise<void> {
    if (typeof version !== 'number')
      return
    await this.restore()
    if (this.schemasVersion !== undefined && this.schemasVersion !== version)
      this.dropSchemas()
    const cached = this.version
    if (cached !== undefined && cached !== version && !this.checkedVersions.has(version)) {
      this.checkedVersions.add(version)
      this.check(loaders).catch(() => {})
    }
  }

  /** The effective schema of a category, from the cache when its version is current. */
  async schema(category: string, loaders: SouqTaxonomyLoaders): Promise<SouqCategorySchema> {
    await this.restore()
    const cached = this.schemas.get(category)
    if (cached)
      return cached

    let request = this.schemaRequests.get(category)
    if (!request) {
      request = loaders.schema(category).then((schema) => {
        this.keepSchema(schema)
        this.observe(schema.taxonomyVersion, loaders).catch(() => {})
        return schema
      })
      this.schemaRequests.set(category, request)
      // A failure (503 while the rules are fixed) is not kept: the next use retries.
      request.catch(() => {}).finally(() => this.schemaRequests.delete(category))
    }
    return request
  }

  private accept(fresh: SouqTaxonomy): SouqTaxonomy {
    const cached = this.taxonomy.value
    if (cached && cached.taxonomyVersion === fresh.taxonomyVersion)
      return cached

    this.taxonomy.value = fresh
    if (this.schemasVersion !== undefined && this.schemasVersion !== fresh.taxonomyVersion)
      this.dropSchemas()
    this.write(souqTaxonomyKey(this.server), { format: SOUQ_CACHE_FORMAT, taxonomy: toRaw(fresh) } satisfies StoredTaxonomy)
    return fresh
  }

  private keepSchema(schema: SouqCategorySchema) {
    if (this.schemasVersion !== schema.taxonomyVersion) {
      this.schemas.clear()
      this.schemasVersion = schema.taxonomyVersion
    }
    // A schema of another version than the cached taxonomy is used for this
    // request but not kept: the taxonomy check that `observe` starts decides.
    const current = this.version
    if (current !== undefined && current !== schema.taxonomyVersion)
      return
    this.schemas.set(schema.category.code, schema)
    this.writeSchemas()
  }

  private dropSchemas() {
    this.schemas.clear()
    this.schemaRequests.clear()
    this.schemasVersion = undefined
    this.storage.del(souqSchemasKey(this.server)).catch(() => {})
  }

  private writeSchemas() {
    if (this.schemasVersion === undefined)
      return
    this.write(souqSchemasKey(this.server), {
      format: SOUQ_CACHE_FORMAT,
      taxonomyVersion: this.schemasVersion,
      schemas: Object.fromEntries(Array.from(this.schemas, ([code, schema]) => [code, toRaw(schema)])),
    } satisfies StoredSchemas)
  }

  private write(key: string, value: unknown) {
    // The cache is a speed-up: a full or missing store only costs requests.
    this.storage.set(key, value).catch(() => {})
  }

  private async readStorage() {
    const [taxonomy, schemas] = await Promise.all([
      this.storage.get<StoredTaxonomy>(souqTaxonomyKey(this.server)).catch(() => undefined),
      this.storage.get<StoredSchemas>(souqSchemasKey(this.server)).catch(() => undefined),
    ])

    // A taxonomy that arrived from the network meanwhile wins.
    if (!this.taxonomy.value && taxonomy?.format === SOUQ_CACHE_FORMAT && typeof taxonomy.taxonomy?.taxonomyVersion === 'number')
      this.taxonomy.value = taxonomy.taxonomy

    if (schemas?.format !== SOUQ_CACHE_FORMAT || typeof schemas.taxonomyVersion !== 'number' || this.schemasVersion !== undefined)
      return
    const version = this.version
    if (version !== undefined && version !== schemas.taxonomyVersion)
      return
    this.schemasVersion = schemas.taxonomyVersion
    for (const [code, schema] of Object.entries(schemas.schemas ?? {}))
      this.schemas.set(code, schema)
  }
}
