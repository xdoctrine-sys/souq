import type { mastodon } from 'masto'
import type { SouqListingRequest } from '~/composables/souq/publish'
import type { SouqCategorySchema, SouqTaxonomy } from '~/types/souq'

/*
 * SOUQ read API through the masto client (design section 6). The client is a
 * proxy that maps the property chain to the URL path (`v1.souq.listings` ->
 * `/api/v1/souq/listings`), adds the access token and camelCases the response,
 * and its `list()` paginator follows the `Link` header: the signed `cursor` of
 * the search and the `max_id` of the Discussions feed need nothing more here.
 *
 * Query strings are passed already encoded: masto would otherwise snake_case
 * the attribute codes of `attr[...]`.
 */

export type SouqStatusPaginator = mastodon.Paginator<mastodon.v1.Status[], mastodon.rest.v1.ListAccountStatusesParams>

interface SouqFeedApi {
  feed: { list: (query?: string) => SouqStatusPaginator }
}

interface SouqRestApi {
  taxonomy: { fetch: () => Promise<SouqTaxonomy> }
  categories: { $select: (code: string) => SouqFeedApi & { schema: { fetch: () => Promise<SouqCategorySchema> } } }
  markets: { $select: (code: string) => SouqFeedApi }
  listings: {
    list: (query: string) => SouqStatusPaginator
    create: (body: SouqListingRequest) => Promise<mastodon.v1.Status>
  }
}

function souqApi(client: mastodon.rest.Client): SouqRestApi {
  return (client.v1 as unknown as { souq: SouqRestApi }).souq
}

// One request per server and per page load: the taxonomy changes rarely and
// the server answers it with an ETag anyway.
const taxonomyRequests = new Map<string, Promise<SouqTaxonomy>>()
const schemaRequests = new Map<string, Promise<SouqCategorySchema>>()

function remember<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let request = cache.get(key)
  if (!request) {
    request = load()
    cache.set(key, request)
    // A failure is not cached, so the next visit retries.
    request.catch(() => cache.delete(key))
  }
  return request
}

export function fetchSouqTaxonomy(client: mastodon.rest.Client, server: string): Promise<SouqTaxonomy> {
  return remember(taxonomyRequests, server, () => souqApi(client).taxonomy.fetch())
}

export function fetchSouqSchema(client: mastodon.rest.Client, server: string, category: string): Promise<SouqCategorySchema> {
  return remember(schemaRequests, `${server} ${category}`, () => souqApi(client).categories.$select(encodeURIComponent(category)).schema.fetch())
}

export function souqListingsPaginator(client: mastodon.rest.Client, query: string): SouqStatusPaginator {
  return souqApi(client).listings.list(query)
}

/**
 * Publishes a listing (T15): one request creates the status and its listing,
 * and answers the full status with `souq_listing`. masto snake_cases the keys
 * of the body; they already are, and the attribute codes are values of the
 * `{ code, value }` list, so they reach the server unchanged.
 */
export function createSouqListing(client: mastodon.rest.Client, body: SouqListingRequest): Promise<mastodon.v1.Status> {
  return souqApi(client).listings.create(body)
}

/** Discussions (T16): posts with a category hashtag and no listing, local by default. */
export function souqFeedPaginator(client: mastodon.rest.Client, scope: { market?: string, category?: string }): SouqStatusPaginator {
  const api = souqApi(client)
  const owner = scope.category
    ? api.categories.$select(encodeURIComponent(scope.category))
    : api.markets.$select(encodeURIComponent(scope.market ?? ''))
  return owner.feed.list()
}

export function isSouqNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { statusCode?: number }).statusCode === 404
}

/**
 * Wraps a paginator so that a 404 on the first page ends the list and calls
 * `onNotFound` instead of showing an error: the Discussions feed answers 404
 * when the server turned it off (SOUQ_SOCIAL_FEED_ENABLED=false).
 */
export function souqPaginatorWithNotFound(paginator: SouqStatusPaginator, onNotFound: () => void): SouqStatusPaginator {
  async function* values() {
    try {
      for await (const page of paginator.values())
        yield page
    }
    catch (error) {
      if (!isSouqNotFound(error))
        throw error
      onNotFound()
    }
  }

  const wrapped = {
    values,
    [Symbol.asyncIterator]: values,
    getDirection: () => paginator.getDirection(),
    setDirection: (direction: 'next' | 'prev') => souqPaginatorWithNotFound(paginator.setDirection(direction), onNotFound),
    then: (onFulfilled?: (value: mastodon.v1.Status[] | undefined) => unknown, onRejected?: (reason: unknown) => unknown) =>
      values().next().then(result => onFulfilled ? onFulfilled(result.value ?? undefined) : result.value, onRejected),
  }
  return wrapped as unknown as SouqStatusPaginator
}
