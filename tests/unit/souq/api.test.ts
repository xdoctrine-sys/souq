import type { SouqStatusPaginator } from '../../../app/composables/souq/api'
import { createRestAPIClient } from 'masto'
import { describe, expect, it, vi } from 'vitest'
import { createSouqListing, renewSouqListing, souqAccountListingsPaginator, souqPaginatorWithNotFound } from '../../../app/composables/souq/api'
import { souqServerFieldErrors } from '../../../app/composables/souq/publish'

function paginatorOf(pages: unknown[][], failure?: unknown): SouqStatusPaginator {
  return {
    async* values() {
      for (const page of pages)
        yield page
      if (failure)
        throw failure
    },
  } as unknown as SouqStatusPaginator
}

async function collect(paginator: SouqStatusPaginator) {
  const pages: unknown[] = []
  for await (const page of paginator.values())
    pages.push(page)
  return pages
}

describe('souq Discussions paginator', () => {
  it('ends quietly and reports when the feed answers 404 (feed turned off)', async () => {
    const onNotFound = vi.fn()
    const pages = await collect(souqPaginatorWithNotFound(paginatorOf([], { statusCode: 404 }), onNotFound))
    expect(pages).toEqual([])
    expect(onNotFound).toHaveBeenCalledOnce()
  })

  it('passes the pages through', async () => {
    const onNotFound = vi.fn()
    const pages = await collect(souqPaginatorWithNotFound(paginatorOf([[{ id: '1' }], [{ id: '2' }]]), onNotFound))
    expect(pages).toEqual([[{ id: '1' }], [{ id: '2' }]])
    expect(onNotFound).not.toHaveBeenCalled()
  })

  it('keeps any other error', async () => {
    const onNotFound = vi.fn()
    await expect(collect(souqPaginatorWithNotFound(paginatorOf([], { statusCode: 500 }), onNotFound))).rejects.toEqual({ statusCode: 500 })
    expect(onNotFound).not.toHaveBeenCalled()
  })
})

describe('souq listing creation through masto', () => {
  const body = {
    status: { status: 'Very clean', visibility: 'public' as const },
    listing: {
      category: 'cars',
      title: 'Land Cruiser',
      price_mode: 'fixed' as const,
      price: '145000',
      price_period: 'once' as const,
      attributes: [{ code: 'mileage_km', value: 42000 }, { code: 'brand', value: 'toyota' }],
    },
  }

  function client(response: Response) {
    const fetch = vi.fn(async (_request: Request) => response)
    vi.stubGlobal('fetch', fetch)
    return { fetch, client: createRestAPIClient({ url: 'https://souq.test', accessToken: 'token' }) }
  }

  it('posts the body unchanged: attribute codes are values, never keys', async () => {
    const { fetch, client: rest } = client(new Response(JSON.stringify({ id: '1', souq_listing: { id: '9' } }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    const status = await createSouqListing(rest, body)

    const request = fetch.mock.calls[0]![0]
    expect(request.method).toBe('POST')
    expect(new URL(request.url).pathname).toBe('/api/v1/souq/listings')
    expect(JSON.parse(await request.text())).toEqual(body)
    expect((status as unknown as { souqListing: { id: string } }).souqListing.id).toBe('9')
    vi.unstubAllGlobals()
  })

  it('gives back the 422 details, keyed in camelCase by masto', async () => {
    const { client: rest } = client(new Response(JSON.stringify({ error: 'listing.price is required', details: { 'listing.price': ['is required'], 'listing.attributes.mileage_km': ['is out of bounds'] } }), { status: 422, headers: { 'Content-Type': 'application/json' } }))
    const error = await createSouqListing(rest, body).catch(e => e)

    expect(error.statusCode).toBe(422)
    expect(souqServerFieldErrors(error.details, ['listing.price', 'listing.attributes.mileage_km']).fields).toEqual({
      'listing.price': ['is required'],
      'listing.attributes.mileage_km': ['is out of bounds'],
    })
    vi.unstubAllGlobals()
  })
})

describe('souq seller listings and renewal through masto', () => {
  function client(response: Response) {
    const fetch = vi.fn(async (_request: Request) => response)
    vi.stubGlobal('fetch', fetch)
    return { fetch, client: createRestAPIClient({ url: 'https://souq.test', accessToken: 'token' }) }
  }

  function json(body: unknown) {
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  it('asks for the seller listings in the chosen states', async () => {
    const { fetch, client: rest } = client(json([{ id: '1', souq_listing: { id: '9', state: 'expired' } }]))
    const page = await souqAccountListingsPaginator(rest, '42', ['expired', 'hidden'])

    const url = new URL(fetch.mock.calls[0]![0].url)
    expect(fetch.mock.calls[0]![0].method).toBe('GET')
    expect(url.pathname).toBe('/api/v1/souq/accounts/42/listings')
    expect(url.searchParams.getAll('state[]')).toEqual(['expired', 'hidden'])
    expect(page).toHaveLength(1)
    vi.unstubAllGlobals()
  })

  it('renews a listing with a POST and gives back the refreshed status', async () => {
    const { fetch, client: rest } = client(json({ id: '1', souq_listing: { id: '9', state: 'active', expires_at: '2027-02-09T12:00:00Z' } }))
    const status = await renewSouqListing(rest, '9')

    const request = fetch.mock.calls[0]![0]
    expect(request.method).toBe('POST')
    expect(new URL(request.url).pathname).toBe('/api/v1/souq/listings/9/renew')
    expect((status as unknown as { souqListing: { expiresAt: string } }).souqListing.expiresAt).toBe('2027-02-09T12:00:00Z')
    vi.unstubAllGlobals()
  })
})
