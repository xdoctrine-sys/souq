import type { mastodon } from 'masto'
import { createRestAPIClient } from 'masto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSouqStory, souqStoriesPaginator } from '../../../app/composables/souq/api'
import { formatStoryTime, nextStorySpeed, storyIndexAfter, storyVideo, storyVideoProblem } from '../../../app/composables/souq/stories'

describe('souq story helpers', () => {
  it('formats the player time', () => {
    expect(formatStoryTime(12.4)).toBe('00:12')
    expect(formatStoryTime(75)).toBe('01:15')
    expect(formatStoryTime(Number.NaN)).toBe('00:00')
  })

  it('cycles the playback speed back to 1', () => {
    expect([1, 1.5, 2, 0.5].map(nextStorySpeed)).toEqual([1.5, 2, 0.5, 1])
    expect(nextStorySpeed(3)).toBe(1)
  })

  it('applies the server rules to a picked video', () => {
    expect(storyVideoProblem({ type: 'video/mp4', width: 720, height: 1280, duration: 30 })).toBeNull()
    expect(storyVideoProblem({ type: 'image/png', width: 720, height: 1280, duration: 0 })).toBe('not_video')
    expect(storyVideoProblem({ type: 'video/mp4', width: 1280, height: 720, duration: 30 })).toBe('horizontal')
    expect(storyVideoProblem({ type: 'video/mp4', width: 720, height: 1280, duration: 61 })).toBe('too_long')
    // A file the browser cannot read is left to the server.
    expect(storyVideoProblem({ type: 'video/quicktime', width: 0, height: 0, duration: 0 })).toBeNull()
  })

  it('keeps the story index inside the list', () => {
    expect(storyIndexAfter(0, -1, 3)).toBe(0)
    expect(storyIndexAfter(1, 1, 3)).toBe(2)
    expect(storyIndexAfter(2, 1, 3)).toBe(2)
    expect(storyIndexAfter(0, 1, 0)).toBe(0)
  })

  it('finds the video of a story, silent ones included', () => {
    const status = (types: string[]) => ({ mediaAttachments: types.map((type, id) => ({ id: String(id), type })) }) as unknown as mastodon.v1.Status
    expect(storyVideo(status(['image', 'gifv']))?.id).toBe('1')
    expect(storyVideo(status(['image']))).toBeUndefined()
  })
})

describe('souq stories API through masto', () => {
  afterEach(() => vi.unstubAllGlobals())

  function client(response: Response) {
    const fetch = vi.fn(async (_request: Request) => response)
    vi.stubGlobal('fetch', fetch)
    return { fetch, client: createRestAPIClient({ url: 'https://souq.test', accessToken: 'token' }) }
  }

  function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }

  it('reads the Stories feed', async () => {
    const { fetch, client: rest } = client(json([{ id: '1', souq_story: { expires_at: '2026-12-13T08:00:00Z' } }]))
    const page = await souqStoriesPaginator(rest)

    expect(fetch.mock.calls[0]![0].method).toBe('GET')
    expect(new URL(fetch.mock.calls[0]![0].url).pathname).toBe('/api/v1/souq/stories')
    expect((page![0] as unknown as { souqStory: { expiresAt: string } }).souqStory.expiresAt).toBe('2026-12-13T08:00:00Z')
  })

  it('publishes a story and gives back the 422 details', async () => {
    const { fetch, client: rest } = client(json({ id: '7' }))
    await createSouqStory(rest, { status: 'Hello', media_ids: ['3'] })

    const request = fetch.mock.calls[0]![0]
    expect(request.method).toBe('POST')
    expect(new URL(request.url).pathname).toBe('/api/v1/souq/stories')
    expect(JSON.parse(await request.text())).toEqual({ status: 'Hello', media_ids: ['3'] })

    const failing = client(json({ error: 'refused', details: { 'status.media_ids': ['must be a vertical video'] } }, 422))
    const error = await createSouqStory(failing.client, { media_ids: ['3'] }).catch(e => e)
    expect(error.statusCode).toBe(422)
    expect(Object.values(error.details).flat()).toEqual(['must be a vertical video'])
  })
})
