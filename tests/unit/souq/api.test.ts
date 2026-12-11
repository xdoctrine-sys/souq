import type { SouqStatusPaginator } from '../../../app/composables/souq/api'
import { describe, expect, it, vi } from 'vitest'
import { souqPaginatorWithNotFound } from '../../../app/composables/souq/api'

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
