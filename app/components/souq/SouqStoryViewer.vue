<script setup lang="ts">
import type { mastodon } from 'masto'
import { souqStoriesPaginator } from '~/composables/souq/api'
import { storyIndexAfter, storyVideo } from '~/composables/souq/stories'

/*
 * Stories screen (SUQ mockup): one story at a time. Wide screens: the author
 * and their pinned posts on the start side, the video in the middle, the
 * actions and the up/down arrows on the end side. Narrow screens: the video
 * fills the screen with the author and actions over it. Next/previous with
 * the arrows, the keyboard, the mouse wheel or a vertical swipe; the next
 * page loads when the end comes near.
 */
const { t } = useI18n()
const { client } = useMasto()

const stories = ref<mastodon.v1.Status[]>([])
const index = ref(0)
const loading = ref(true)
const failed = ref(false)
let pages: AsyncIterator<mastodon.v1.Status[] | undefined> | undefined
let done = false

const story = computed(() => stories.value[index.value])

async function loadMore() {
  if (done || !pages)
    return
  try {
    const page = await pages.next()
    if (page.done || !page.value?.length)
      done = true
    else
      stories.value = [...stories.value, ...page.value.filter(status => storyVideo(status))]
  }
  catch (error) {
    console.error(error)
    failed.value = stories.value.length === 0
    done = true
  }
}

async function start() {
  pages = souqStoriesPaginator(client.value).values()
  await loadMore()
  loading.value = false
}

function go(delta: number) {
  index.value = storyIndexAfter(index.value, delta, stories.value.length)
  if (index.value >= stories.value.length - 2)
    loadMore()
}

// One step per gesture: a trackpad sends dozens of wheel events.
let wheelLock = false
function onWheel(event: WheelEvent) {
  if (wheelLock || Math.abs(event.deltaY) < 20)
    return
  wheelLock = true
  setTimeout(() => wheelLock = false, 600)
  go(event.deltaY > 0 ? 1 : -1)
}

let touchY: number | null = null
function onTouchStart(event: TouchEvent) {
  touchY = event.touches[0]?.clientY ?? null
}
function onTouchEnd(event: TouchEvent) {
  const end = event.changedTouches[0]?.clientY
  if (touchY !== null && end !== undefined && Math.abs(end - touchY) > 60)
    go(end < touchY ? 1 : -1)
  touchY = null
}

onKeyStroke(['ArrowDown', 'ArrowUp'], (event) => {
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, [contenteditable="true"]'))
    return
  event.preventDefault()
  go(event.key === 'ArrowDown' ? 1 : -1)
})

onMounted(start)
</script>

<template>
  <div data-testid="souq-story-viewer">
    <TimelineSkeleton v-if="loading" />
    <p v-else-if="failed" p5 text-secondary text-center>
      {{ t('souq.stories.load_error') }}
    </p>
    <div v-else-if="!story" p10 flex="~ col gap3" items-center text-center text-secondary>
      <span i-ri:slideshow-3-line text-4xl aria-hidden="true" />
      <p>{{ t('souq.stories.empty') }}</p>
    </div>
    <div
      v-else
      class="souq-story-stage"
      flex justify-center gap6 px2 py3 xl:px6
      @wheel.passive="onWheel"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <aside hidden xl:flex flex-col justify-end w-80 shrink-0 pb2>
        <SouqStoryAuthor :key="story.id" :status="story" />
      </aside>

      <div relative h-full max-w-full shrink-0 style="aspect-ratio: 9 / 16">
        <SouqStoryPlayer :key="story.id" :status="story" />
        <div xl:hidden absolute inset-is-0 bottom-20 inset-ie-16 p3 text-white>
          <SouqStoryAuthor :key="story.id" :status="story" overlay />
        </div>
        <div xl:hidden absolute inset-ie-2 bottom-24>
          <SouqStoryActions :key="story.id" :status="story" />
        </div>
      </div>

      <div hidden xl:flex flex-col justify-between items-center py2 shrink-0>
        <div flex="~ col gap3" items-center>
          <NuxtLink
            v-if="currentUser"
            to="/stories/new"
            w-12 h-12 rounded-full btn-solid flex items-center justify-center mb-24
            :aria-label="t('souq.stories.create')"
            :title="t('souq.stories.create')"
          >
            <span i-ri:add-line text-2xl aria-hidden="true" />
          </NuxtLink>
          <button type="button" w-12 h-12 rounded-full bg-active flex items-center justify-center :disabled="index === 0" :aria-label="t('souq.stories.previous')" @click="go(-1)">
            <span i-ri:arrow-up-s-line text-2xl aria-hidden="true" />
          </button>
          <button type="button" w-12 h-12 rounded-full bg-active flex items-center justify-center :disabled="index >= stories.length - 1" :aria-label="t('souq.stories.next')" @click="go(1)">
            <span i-ri:arrow-down-s-line text-2xl aria-hidden="true" />
          </button>
        </div>
        <div class="souq-story-side-actions">
          <SouqStoryActions :key="story.id" :status="story" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Under the header and above the bottom bar on phones; nearly full height on
   wide screens, where the header is hidden. */
.souq-story-stage {
  height: calc(100dvh - 7.5rem);
}
@media (min-width: 640px) {
  .souq-story-stage {
    height: calc(100dvh - 4rem);
  }
}
@media (min-width: 1280px) {
  /* MainContent keeps a 1.5rem spacer above its content there. */
  .souq-story-stage {
    height: calc(100dvh - 1.5rem);
  }
}
/* On wide screens the actions sit on the page, not on the video. */
.souq-story-side-actions :deep([data-testid='souq-story-actions']) {
  color: var(--c-text-base);
}
</style>
