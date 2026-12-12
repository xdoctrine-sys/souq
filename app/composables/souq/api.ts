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
    $select: (id: string) => { renew: { create: () => Promise<mastodon.v1.Status> } }
  }
  accounts: { $select: (id: string) => { listings: { list: (query: string) => SouqStatusPaginator } } }
  stories: {
    list: () => SouqStatusPaginator
    create: (body: SouqStoryRequest) => Promise<mastodon.v1.Status>
  }
}

/** Body of `POST /api/v1/souq/stories`: one processed vertical video, public. */
export interface SouqStoryRequest {
  status?: string
  media_ids: string[]
  language?: string
}

function souqApi(client: mastodon.rest.Client): SouqRestApi {
  return (client.v1 as unknown as { souq: SouqRestApi }).souq
}

/** The whole taxonomy, from the network. Cached by `~/composables/souq/taxonomy-cache`. */
export function fetchSouqTaxonomy(client: mastodon.rest.Client): Promise<SouqTaxonomy> {
  return souqApi(client).taxonomy.fetch()
}

/** The effective schema of a category, from the network. Cached by `~/composables/souq/taxonomy-cache`. */
export function fetchSouqSchema(client: mastodon.rest.Client, category: string): Promise<SouqCategorySchema> {
  return souqApi(client).categories.$select(encodeURIComponent(category)).schema.fetch()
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

/** The states a seller reads in their own listings; `expired` and `hidden` are theirs alone. */
export const SOUQ_OWNER_STATES = ['active', 'reserved', 'sold', 'expired', 'hidden'] as const
export type SouqOwnerState = typeof SOUQ_OWNER_STATES[number]

/**
 * The listings of one seller, newest first. The seller asks for any of their
 * own states; the server refuses `expired` and `hidden` to anybody else.
 */
export function souqAccountListingsPaginator(client: mastodon.rest.Client, accountId: string, states: readonly SouqOwnerState[]): SouqStatusPaginator {
  const query = states.map(state => `state[]=${encodeURIComponent(state)}`).join('&')
  return souqApi(client).accounts.$select(encodeURIComponent(accountId)).listings.list(query)
}

/**
 * Puts a listing back on sale for a full period (owner only). Answers the full
 * status with the refreshed `souq_listing`.
 */
export function renewSouqListing(client: mastodon.rest.Client, listingId: string): Promise<mastodon.v1.Status> {
  return souqApi(client).listings.$select(encodeURIComponent(listingId)).renew.create()
}

/** Discussions (T16): posts with a category hashtag and no listing, local by default. */
export function souqFeedPaginator(client: mastodon.rest.Client, scope: { market?: string, category?: string }): SouqStatusPaginator {
  const api = souqApi(client)
  const owner = scope.category
    ? api.categories.$select(encodeURIComponent(scope.category))
    : api.markets.$select(encodeURIComponent(scope.market ?? ''))
  return owner.feed.list()
}

/** Stories feed: recent stories of this server, newest first (`max_id` pagination). */
export function souqStoriesPaginator(client: mastodon.rest.Client): SouqStatusPaginator {
  return souqApi(client).stories.list()
}

/** Publishes a story; answers the full status with `souq_story`. */
export function createSouqStory(client: mastodon.rest.Client, body: SouqStoryRequest): Promise<mastodon.v1.Status> {
  return souqApi(client).stories.create(body)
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
