<script setup lang="ts">
import type { mastodon } from 'masto'
import { souqStoriesPaginator } from '~/composables/souq/api'
import { applyStoryStreamEvent, isPlayableStory, storyIndexAfter } from '~/composables/souq/stories'

/*
 * Stories feed (SUQ mockup, VideoFeed): a vertical feed of full-height
 * cards with scroll snapping, like Reels. The active card is the one in view;
 * the wheel (one story per gesture), the keyboard (arrows, Page Up/Down,
 * Space to pause, M for sound), a swipe or the round arrows move to the next
 * or previous story. Stories autoplay muted.
 *
 * Like the Mastodon home timeline the feed is paginated (`max_id`, the next
 * page loads when the end comes near) and stays live: new stories arrive
 * through the streaming API (`public:local:media`) and wait behind a "new
 * stories" button so the story being watched never moves; edits and
 * deletions apply in place.
 */
const { t } = useI18n()
const { client } = useMasto()
const { formatNumber } = useHumanReadableNumber()

const lists = reactive<{ stories: mastodon.v1.Status[], incoming: mastodon.v1.Status[] }>({ stories: [], incoming: [] })
const index = ref(0)
const loading = ref(true)
const failed = ref(false)
const playing = ref(true)
const muted = ref(true)
const autoScroll = ref(false)
const commentsOpen = ref(false)
let pages: AsyncIterator<mastodon.v1.Status[] | undefined> | undefined
let done = false
let fetching = false

const stories = computed(() => lists.stories)
const story = computed(() => stories.value[index.value])
const canGoPrev = computed(() => index.value > 0)
const canGoNext = computed(() => index.value < stories.value.length - 1)

async function loadMore() {
  if (done || fetching || !pages)
    return
  fetching = true
  try {
    const page = await pages.next()
    if (page.done || !page.value?.length) {
      done = true
    }
    else {
      const known = new Set(lists.stories.map(status => status.id))
      lists.stories = [...lists.stories, ...page.value.filter(status => isPlayableStory(status) && !known.has(status.id))]
    }
  }
  catch (error) {
    console.error(error)
    failed.value = lists.stories.length === 0
    done = true
  }
  finally {
    fetching = false
  }
}

const stream = useStreaming(streaming => streaming.public.local.media.subscribe())
watch(stream, async (subscription) => {
  if (!subscription)
    return
  for await (const event of subscription) {
    if (event.event === 'update' || event.event === 'status.update')
      cacheStatus(event.payload, undefined, true)
    else if (event.event === 'delete')
      removeCachedStatus(event.payload)
    index.value = applyStoryStreamEvent(lists, index.value, event)
    // Nothing on screen yet: show the new story at once.
    if (!lists.stories.length && lists.incoming.length && !loading.value)
      showIncoming()
  }
}, { immediate: true })

function showIncoming() {
  const known = new Set(lists.stories.map(status => status.id))
  lists.stories = [...lists.incoming.filter(status => !known.has(status.id)), ...lists.stories]
  lists.incoming = []
  setIndex(0)
  scrollToActive('auto')
}

function setIndex(value: number) {
  const next = storyIndexAfter(value, 0, stories.value.length)
  if (next !== index.value) {
    index.value = next
    playing.value = true
  }
  if (index.value >= stories.value.length - 3)
    loadMore()
}

const go = (delta: number) => setIndex(storyIndexAfter(index.value, delta, stories.value.length))

// ------------------------------------------------------------ scrolling

const scroller = useTemplateRef<HTMLElement>('scroller')
let programmatic = false
let settle: ReturnType<typeof setTimeout> | undefined

function scrollToActive(behavior: ScrollBehavior = 'smooth') {
  const element = scroller.value
  if (!element)
    return
  programmatic = true
  element.scrollTo({ top: index.value * element.clientHeight, behavior })
  clearTimeout(settle)
  settle = setTimeout(() => programmatic = false, 360)
}

function onScroll() {
  const element = scroller.value
  if (programmatic || !element || element.clientHeight === 0)
    return
  setIndex(Math.round(element.scrollTop / element.clientHeight))
}

watch(index, () => scrollToActive())

// One story per wheel gesture (a trackpad sends dozens of events).
let wheelLockUntil = 0
function onWheel(event: WheelEvent) {
  if (commentsOpen.value || Math.abs(event.deltaY) < 28)
    return
  event.preventDefault()
  const now = Date.now()
  if (now < wheelLockUntil)
    return
  wheelLockUntil = now + 360
  go(event.deltaY > 0 ? 1 : -1)
}

useEventListener(scroller, 'wheel', onWheel, { passive: false })

let touchY: number | null = null
function onTouchStart(event: TouchEvent) {
  touchY = event.touches[0]?.clientY ?? null
}
function onTouchEnd(event: TouchEvent) {
  const end = event.changedTouches[0]?.clientY
  if (touchY !== null && end !== undefined && Math.abs(touchY - end) >= 42 && !commentsOpen.value)
    go(touchY > end ? 1 : -1)
  touchY = null
}

useEventListener('keydown', (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null
  if (commentsOpen.value || target?.closest('input, textarea, select, [contenteditable="true"]'))
    return
  switch (event.key) {
    case 'ArrowDown':
    case 'PageDown':
      event.preventDefault()
      go(1)
      break
    case 'ArrowUp':
    case 'PageUp':
      event.preventDefault()
      go(-1)
      break
    case ' ':
      event.preventDefault()
      playing.value = !playing.value
      break
    case 'm':
    case 'M':
      event.preventDefault()
      muted.value = !muted.value
      break
  }
})

onMounted(async () => {
  pages = souqStoriesPaginator(client.value).values()
  await loadMore()
  loading.value = false
})
</script>

<template>
  <div class="souq-stories" relative flex data-testid="souq-story-viewer">
    <section relative flex h-full min-w-0 flex-1 flex-col bg-base>
      <TimelineSkeleton v-if="loading" />
      <p v-else-if="failed" p5 text-secondary text-center>
        {{ t('souq.stories.load_error') }}
      </p>
      <div v-else-if="!stories.length" p10 flex="~ col gap3" items-center text-center text-secondary>
        <span i-ri:slideshow-3-line text-4xl aria-hidden="true" />
        <p>{{ t('souq.stories.empty') }}</p>
      </div>
      <template v-else>
        <button
          v-if="lists.incoming.length"
          type="button"
          absolute top-3 inset-x-0 mx-auto w-max z-30 btn-solid rounded-full px4 py1.5 text-13px font-semibold flex items-center gap1 shadow
          data-testid="souq-story-incoming"
          @click="showIncoming"
        >
          <span i-ri:arrow-up-line aria-hidden="true" />
          {{ t('souq.stories.new_stories', lists.incoming.length, { named: { v: formatNumber(lists.incoming.length) } }) }}
        </button>
        <div
          ref="scroller"
          h-full w-full overflow-y-auto
          class="souq-stories-scroller"
          data-testid="souq-story-scroller"
          @scroll.passive="onScroll"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <div v-for="(item, position) in stories" :key="item.id" h-full w-full class="souq-stories-snap">
            <SouqStoryCard
              :status="item"
              :active="position === index"
              :near="Math.abs(position - index) <= 1"
              :playing="playing"
              :muted="muted"
              :auto-scroll="autoScroll"
              :comments-open="commentsOpen && position === index"
              :can-go-prev="canGoPrev"
              :can-go-next="canGoNext"
              @toggle-play="playing = !playing"
              @paused="playing = false"
              @toggle-mute="muted = !muted"
              @toggle-auto-scroll="autoScroll = !autoScroll"
              @toggle-comments="commentsOpen = !commentsOpen"
              @prev="go(-1)"
              @next="go(1)"
            />
          </div>
        </div>
      </template>
    </section>
    <SouqStoryComments v-if="commentsOpen && story" :key="story.id" :status="story" @close="commentsOpen = false" />
  </div>
</template>

<style scoped>
/* Mockup tokens (maquette.css). The overlay sits on the video, so its text
   stays light in both themes. */
.souq-stories {
  --c-stage: color-mix(in srgb, var(--c-bg-active) 88%, #261e1c);
  --c-overlay-text: #f3f3f3;
  --c-overlay-text-muted: rgb(243 243 243 / 0.78);
  --c-overlay-ring: rgb(243 243 243 / 0.25);
  --c-overlay-glass: rgb(243 243 243 / 0.12);
  --c-overlay-scrim: rgb(17 17 17 / 0.55);
  --c-overlay-scrim-soft: rgb(17 17 17 / 0.22);
  --c-overlay-control-bg: color-mix(in srgb, var(--c-bg-active) 85%, transparent);
  --c-overlay-control-hover: var(--c-bg-active);
  --c-progress-track: rgb(243 243 243 / 0.38);
  /* Under the top bar (3.5rem), the page header and above the bottom bar on phones. */
  height: calc(100dvh - 11rem);
}
@media (min-width: 640px) {
  .souq-stories {
    height: calc(100dvh - 7rem);
  }
}
@media (min-width: 1280px) {
  /* MainContent keeps a 1.5rem spacer above its content there. */
  .souq-stories {
    height: calc(100dvh - 5rem);
  }
}
.souq-stories-scroller {
  scroll-snap-type: y mandatory;
  scroll-behavior: smooth;
  scrollbar-width: none;
}
.souq-stories-scroller::-webkit-scrollbar {
  display: none;
}
.souq-stories-snap {
  scroll-snap-align: start;
  scroll-snap-stop: always;
}
</style>
