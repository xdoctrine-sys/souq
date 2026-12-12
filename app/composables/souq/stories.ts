import type { mastodon } from 'masto'

/*
 * Stories (ben, 2026-12-12): a story is a public status with one vertical
 * video of at most a minute. The server enforces the rules; the checks here
 * only spare the user an upload that would be refused.
 */

export const SOUQ_STORY_MAX_SECONDS = 60
export const SOUQ_STORY_SPEEDS = [1, 1.5, 2, 0.5] as const
/** Pinned posts shown next to a story (the server allows 6 per account). */
export const SOUQ_STORY_PINNED_LIMIT = 6

export type SouqStoryVideoProblem = 'not_video' | 'horizontal' | 'too_long'

/** `12.4` -> `00:12`, `75` -> `01:15`. */
export function formatStoryTime(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const minutes = Math.floor(total / 60)
  return `${String(minutes).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** The next playback speed of the speed button, back to 1 after the last. */
export function nextStorySpeed(speed: number): number {
  const index = SOUQ_STORY_SPEEDS.indexOf(speed as typeof SOUQ_STORY_SPEEDS[number])
  return SOUQ_STORY_SPEEDS[(index + 1) % SOUQ_STORY_SPEEDS.length]!
}

/** Same rules as the server, on the size and duration read by the browser. */
export function storyVideoProblem(video: { type: string, width: number, height: number, duration: number }): SouqStoryVideoProblem | null {
  if (!video.type.startsWith('video/'))
    return 'not_video'
  // The browser could not read the file (codec): the server decides.
  if (video.width === 0 && video.height === 0)
    return null
  if (!(video.width > 0 && video.height > video.width))
    return 'horizontal'
  if (video.duration > SOUQ_STORY_MAX_SECONDS)
    return 'too_long'
  return null
}

/** The video of a story (a silent video is a `gifv`). */
export function storyVideo(status: mastodon.v1.Status): mastodon.v1.MediaAttachment | undefined {
  return status.mediaAttachments.find(media => media.type === 'video' || media.type === 'gifv')
}

/** Index after a move, kept inside the list. */
export function storyIndexAfter(index: number, delta: number, length: number): number {
  if (length <= 0)
    return 0
  return Math.min(Math.max(index + delta, 0), length - 1)
}

/** Reads size and duration of a local video file before uploading it. */
export function readVideoFile(file: File): Promise<{ type: string, width: number, height: number, duration: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    const done = (width: number, height: number, duration: number) => {
      URL.revokeObjectURL(url)
      resolve({ type: file.type, width, height, duration })
    }
    video.onloadedmetadata = () => done(video.videoWidth, video.videoHeight, video.duration)
    video.onerror = () => done(0, 0, 0)
    video.src = url
  })
}

/** A story arrived by streaming (`update` on `public:local:media`), if it is one. */
export function isPlayableStory(status: mastodon.v1.Status): boolean {
  return !!status.souqStory && !!storyVideo(status)
}

export interface SouqStoryLists {
  /** Stories on screen, newest first. */
  stories: mastodon.v1.Status[]
  /** Stories received by streaming, not shown yet (newest first). */
  incoming: mastodon.v1.Status[]
}

/**
 * Applies one streaming event to the Stories lists, like the Mastodon home
 * timeline: a new story waits in `incoming` (shown behind a "new stories"
 * button, so the story being watched never moves), an edit replaces the
 * story in place, and a deletion removes it. Returns the index of the story
 * on screen after the change.
 */
export function applyStoryStreamEvent(lists: SouqStoryLists, index: number, event: { event: string, payload: unknown }): number {
  if (event.event === 'update') {
    const status = event.payload as mastodon.v1.Status
    if (!isPlayableStory(status) || lists.stories.some(story => story.id === status.id) || lists.incoming.some(story => story.id === status.id))
      return index
    lists.incoming.unshift(status)
    return index
  }

  if (event.event === 'status.update') {
    const status = event.payload as mastodon.v1.Status
    for (const list of [lists.stories, lists.incoming]) {
      const position = list.findIndex(story => story.id === status.id)
      if (position < 0)
        continue
      if (isPlayableStory(status))
        list[position] = status
      else
        list.splice(position, 1)
    }
    return Math.min(index, Math.max(lists.stories.length - 1, 0))
  }

  if (event.event === 'delete') {
    const id = event.payload as string
    lists.incoming = lists.incoming.filter(story => story.id !== id)
    const position = lists.stories.findIndex(story => story.id === id)
    if (position < 0)
      return index
    lists.stories.splice(position, 1)
    const next = position < index ? index - 1 : index
    return Math.min(next, Math.max(lists.stories.length - 1, 0))
  }

  return index
}
