<script setup lang="ts">
import type { mastodon } from 'masto'
import { formatStoryTime, nextStorySpeed, storyVideo } from '~/composables/souq/stories'

/*
 * One story of the Stories feed (SUQ mockup, VideoCard). Wide screens: the
 * author, the text and the pinned posts on the start side, the 9:16 stage in
 * the middle, the actions on the end side, the up/down circles centered on
 * the end edge. Narrow screens: the stage fills the card, author and actions
 * over it.
 *
 * Only the active card plays. Its neighbours load their video ahead
 * (`near`), the others show the poster only.
 */
const props = defineProps<{
  status: mastodon.v1.Status
  active: boolean
  near: boolean
  playing: boolean
  muted: boolean
  autoScroll: boolean
  commentsOpen: boolean
  canGoPrev: boolean
  canGoNext: boolean
}>()

const emit = defineEmits<{
  togglePlay: []
  toggleMute: []
  toggleAutoScroll: []
  toggleComments: []
  paused: []
  prev: []
  next: []
}>()

const { t } = useI18n()
const media = computed(() => storyVideo(props.status))
const video = useTemplateRef<HTMLVideoElement>('video')

const current = ref(0)
const duration = ref((media.value?.meta?.original as { duration?: number } | null | undefined)?.duration ?? 0)
const speed = ref(1)
const progress = computed(() => duration.value > 0 ? Math.min(current.value / duration.value, 1) * 100 : 0)

// Progress follows the video frame by frame while it plays.
let frame = 0
function tick() {
  if (video.value)
    current.value = video.value.currentTime
  frame = requestAnimationFrame(tick)
}
function stopTick() {
  cancelAnimationFrame(frame)
}

async function sync() {
  const element = video.value
  if (!element)
    return
  element.muted = props.muted
  element.playbackRate = speed.value
  if (props.active && props.playing) {
    try {
      await element.play()
      stopTick()
      tick()
    }
    catch {
      // Autoplay refused (sound on without a gesture): show the play button.
      emit('paused')
    }
  }
  else {
    element.pause()
    stopTick()
    if (!props.active) {
      element.currentTime = 0
      current.value = 0
    }
  }
}

watch(() => [props.active, props.playing, props.muted, video.value], sync, { flush: 'post' })
onMounted(sync)
onBeforeUnmount(stopTick)

function onEnded() {
  if (props.autoScroll && props.canGoNext) {
    emit('next')
    return
  }
  if (video.value) {
    video.value.currentTime = 0
    sync()
  }
}

function seek(event: MouseEvent) {
  const bar = event.currentTarget as HTMLElement
  const rect = bar.getBoundingClientRect()
  const rtl = getComputedStyle(bar).direction === 'rtl'
  const ratio = rtl ? (rect.right - event.clientX) / rect.width : (event.clientX - rect.left) / rect.width
  if (video.value && duration.value > 0) {
    video.value.currentTime = Math.min(Math.max(ratio, 0), 1) * duration.value
    current.value = video.value.currentTime
  }
}

function changeSpeed() {
  speed.value = nextStorySpeed(speed.value)
  if (video.value)
    video.value.playbackRate = speed.value
}
</script>

<template>
  <article
    relative flex h-full w-full items-stretch justify-center py-8px ps-8px pe-0 md:items-center md:p-16px md:pe-72px
    :data-active="active ? 'true' : 'false'"
    data-testid="souq-story-card"
  >
    <div flex h-full w-full items-stretch justify-center md:w-auto md:max-w-full md:items-end md:gap-20px xl:gap-28px>
      <div hidden shrink-0 flex-col justify-end pb-4px md:flex md:w-248px xl:w-288px>
        <SouqStoryAuthor :status="status" variant="side" />
        <SouqStoryPinned v-if="near" :account="status.account" />
      </div>

      <div
        relative flex h-full w-full items-center justify-center overflow-hidden
        class="bg-$c-stage rounded-s-14px rounded-e-0 md:w-auto md:max-w-full md:shrink-0 md:rounded-16px md:border md:border-base md:aspect-[9/16]"
        data-testid="souq-story-player"
      >
        <video
          v-if="media && near"
          ref="video"
          :src="media.url ?? undefined"
          :poster="media.previewUrl ?? undefined"
          :aria-label="media.description || t('souq.stories.video')"
          :loop="!autoScroll"
          muted playsinline :preload="active ? 'auto' : 'metadata'"
          h-full w-full cursor-pointer object-cover
          @click="emit('togglePlay')"
          @loadedmetadata="duration = ($event.target as HTMLVideoElement).duration || duration"
          @ended="onEnded"
        />
        <img v-else-if="media?.previewUrl" :src="media.previewUrl" alt="" h-full w-full object-cover loading="lazy">

        <div
          pointer-events-none absolute inset-x-0 bottom-0 h-185px md:h-110px
          style="background: linear-gradient(to top, var(--c-overlay-scrim), var(--c-overlay-scrim-soft) 55%, transparent)"
        />

        <button
          v-if="active && !playing"
          type="button"
          class="bg-$c-overlay-scrim-soft" absolute inset-0 z-10 flex items-center justify-center transition
          :aria-label="t('souq.stories.play')"
          @click="emit('togglePlay')"
        >
          <span class="bg-$c-overlay-scrim text-$c-overlay-text" flex items-center justify-center w-64px h-64px rounded-full style="backdrop-filter: blur(2px)">
            <svg class="rtl-flip" ms-1 w-30px h-30px viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z" /></svg>
          </span>
        </button>

        <div absolute bottom-74px inset-ie-12px z-20 flex md:hidden>
          <SouqStoryActions :status="status" surface="overlay" :comments-open="commentsOpen" @toggle-comments="emit('toggleComments')" />
        </div>

        <div absolute inset-x-0 bottom-0 z-20 flex flex-col px-14px pb-14px md:px-16px>
          <div pe-48px md:hidden>
            <SouqStoryAuthor :status="status" variant="overlay" />
          </div>
          <div
            role="progressbar"
            :aria-label="t('souq.stories.progress')"
            :aria-valuenow="Math.round(progress)"
            aria-valuemin="0"
            aria-valuemax="100"
            class="group"
            mt-14px md:mt-0 flex h-12px w-full cursor-pointer items-center
            @click.stop="seek"
          >
            <div class="bg-$c-progress-track" h-3px w-full overflow-hidden rounded-full transition-height group-hover:h-5px>
              <div class="bg-$c-overlay-text" h-full rounded-full transition-width duration-75 :style="{ width: `${progress}%` }" />
            </div>
          </div>
          <div class="text-$c-overlay-text-muted" mt-10px flex h-24px items-center justify-between>
            <div flex items-center gap-10px>
              <button type="button" class="souq-story-control" flex style="color: var(--c-overlay-text)" :aria-label="playing && active ? t('souq.stories.pause') : t('souq.stories.play')" data-testid="souq-story-play" @click.stop="emit('togglePlay')">
                <svg v-if="playing && active" w-16px h-16px viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2" /><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2" /></svg>
                <svg v-else class="rtl-flip" ms-0.5 w-16px h-16px viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.8v14.4L19 12 7 4.8Z" /></svg>
              </button>
              <span class="text-$c-overlay-text-muted" dir="ltr" text-13px font-medium tabular-nums tracking-wide>{{ formatStoryTime(current) }} / {{ formatStoryTime(duration) }}</span>
            </div>
            <div relative flex items-center gap-12px md:gap-14px>
              <button type="button" class="souq-story-control" flex px-1 text-12px font-semibold tabular-nums :aria-label="t('souq.stories.speed')" dir="ltr" @click.stop="changeSpeed">
                {{ speed.toFixed(1) }}x
              </button>
              <button type="button" class="souq-story-control" flex md:hidden :class="commentsOpen ? '!text-primary' : ''" :aria-label="t('action.reply')" :aria-expanded="commentsOpen" @click.stop="emit('toggleComments')">
                <svg w-17px h-17px viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.2c-5.3 0-9.6 3.7-9.6 8.3 0 2.1.9 4 2.5 5.5-.1 1.4-.7 2.9-1.4 3.8 1.9-.1 3.7-.7 5-1.5 1.1.3 2.3.5 3.5.5 5.3 0 9.6-3.7 9.6-8.3S17.3 3.2 12 3.2Z" /></svg>
              </button>
              <button type="button" class="souq-story-control" hidden md:flex :class="autoScroll ? '!text-primary' : ''" :aria-label="t('souq.stories.auto_scroll')" :aria-pressed="autoScroll" data-testid="souq-story-autoscroll" @click.stop="emit('toggleAutoScroll')">
                <svg w-17px h-17px viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5" /><path stroke-linecap="round" stroke-linejoin="round" d="M12 8.5v7m0 0-3-3m3 3 3-3" /></svg>
              </button>
              <button type="button" class="souq-story-control" flex :aria-label="muted ? t('souq.stories.unmute') : t('souq.stories.mute')" :aria-pressed="!muted" data-testid="souq-story-mute" @click.stop="emit('toggleMute')">
                <svg v-if="muted" class="rtl-flip" w-18px h-18px viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linejoin="round" d="M11 5 6 9H3v6h3l5 4V5Z" /><path stroke-linecap="round" d="m22 9-6 6M16 9l6 6" /></svg>
                <svg v-else class="rtl-flip" w-18px h-18px viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linejoin="round" d="M11 5 6 9H3v6h3l5 4V5Z" /><path stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
              </button>
              <NuxtLink :to="getStatusRoute(status)" class="souq-story-control" flex :aria-label="t('souq.stories.open_post')" @click.stop>
                <svg w-18px h-18px viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="18.5" cy="12" r="1.8" /></svg>
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>

      <div hidden shrink-0 flex-col justify-end pb-8px md:flex>
        <SouqStoryActions :status="status" surface="side" :comments-open="commentsOpen" @toggle-comments="emit('toggleComments')" />
      </div>
    </div>

    <div absolute inset-ie-20px top="1/2" z-20 hidden flex-col items-center gap-16px md:flex style="transform: translateY(-50%)">
      <button type="button" class="souq-story-circle" :disabled="!canGoPrev" :aria-label="t('souq.stories.previous')" data-testid="souq-story-prev" @click.stop="emit('prev')">
        <svg w-18px h-18px viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m6 15 6-6 6 6" /></svg>
      </button>
      <button type="button" class="souq-story-circle" :disabled="!canGoNext" :aria-label="t('souq.stories.next')" data-testid="souq-story-next" @click.stop="emit('next')">
        <svg w-18px h-18px viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" /></svg>
      </button>
    </div>
  </article>
</template>

<style scoped>
/* Mockup `btn-control` and `btn-circle-nav`. */
.souq-story-control {
  position: relative;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  border-radius: 4px;
  color: var(--c-overlay-text-muted);
  transition: color 0.15s, background-color 0.15s;
}
.souq-story-control:hover {
  color: var(--c-overlay-text);
  background: var(--c-overlay-glass);
}
.souq-story-circle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 9999px;
  background: var(--c-overlay-control-bg);
  color: var(--c-text-base);
  transition: background-color 0.15s;
}
.souq-story-circle:hover {
  background: var(--c-overlay-control-hover);
}
.souq-story-circle:disabled {
  cursor: default;
  opacity: 0.7;
  color: var(--c-text-secondary);
  background: var(--c-overlay-control-bg);
}
</style>
