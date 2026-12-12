<script setup lang="ts">
import type { mastodon } from 'masto'
import { formatStoryTime, nextStorySpeed, storyVideo } from '~/composables/souq/stories'

/*
 * Video of a story (SUQ mockup): plays on its own, loops, starts muted
 * because browsers block autoplay with sound. Controls: play/pause, progress
 * (click to seek), time, speed, sound, and "…" to open the post.
 */
const { status, active = true } = defineProps<{
  status: mastodon.v1.Status
  /** Only the story on screen plays. */
  active?: boolean
}>()

const { t } = useI18n()
const media = computed(() => storyVideo(status))
const video = useTemplateRef<HTMLVideoElement>('video')

const playing = ref(false)
const current = ref(0)
const duration = ref(0)
const speed = ref(1)
/** Shared by every story: once the sound is on, it stays on. */
const muted = useState('souq-story-muted', () => true)

const progress = computed(() => duration.value > 0 ? Math.min(current.value / duration.value, 1) : 0)

function play() {
  video.value?.play().catch(() => {
    playing.value = false
  })
}

function toggle() {
  if (!video.value)
    return
  if (video.value.paused)
    play()
  else
    video.value.pause()
}

function seek(event: MouseEvent) {
  const bar = event.currentTarget as HTMLElement
  const rect = bar.getBoundingClientRect()
  // The bar follows the reading direction: in RTL it fills from the right.
  const rtl = getComputedStyle(bar).direction === 'rtl'
  const ratio = rtl ? (rect.right - event.clientX) / rect.width : (event.clientX - rect.left) / rect.width
  if (video.value && duration.value > 0)
    video.value.currentTime = Math.min(Math.max(ratio, 0), 1) * duration.value
}

function changeSpeed() {
  speed.value = nextStorySpeed(speed.value)
  if (video.value)
    video.value.playbackRate = speed.value
}

watch(() => active, (value) => {
  if (!video.value)
    return
  if (value)
    play()
  else
    video.value.pause()
})

onMounted(() => {
  if (active)
    play()
})
</script>

<template>
  <div relative h-full w-full bg-black rounded-xl overflow-hidden data-testid="souq-story-player">
    <video
      v-if="media"
      ref="video"
      :src="media.url ?? undefined"
      :poster="media.previewUrl ?? undefined"
      :aria-label="media.description || t('souq.stories.video')"
      :muted="muted"
      playsinline loop preload="metadata"
      h-full w-full object-contain cursor-pointer
      @click="toggle"
      @play="playing = true"
      @pause="playing = false"
      @timeupdate="current = ($event.target as HTMLVideoElement).currentTime"
      @loadedmetadata="duration = ($event.target as HTMLVideoElement).duration"
    />

    <div absolute inset-x-0 bottom-0 px4 pb3 pt8 text-white style="background: linear-gradient(to top, rgb(0 0 0 / 0.6), transparent)">
      <div
        h-1.5 rounded-full bg-white:30 cursor-pointer mb3
        role="slider"
        :aria-label="t('souq.stories.progress')"
        aria-valuemin="0"
        :aria-valuemax="Math.round(duration)"
        :aria-valuenow="Math.round(current)"
        tabindex="0"
        @click="seek"
      >
        <div h-full rounded-full bg-white :style="{ width: `${progress * 100}%` }" />
      </div>
      <div flex items-center gap3>
        <button type="button" :aria-label="playing ? t('souq.stories.pause') : t('souq.stories.play')" @click="toggle">
          <span :class="playing ? 'i-ri:pause-fill' : 'i-ri:play-fill'" text-xl block aria-hidden="true" />
        </button>
        <span text-sm tabular-nums dir="ltr">{{ formatStoryTime(current) }} / {{ formatStoryTime(duration) }}</span>
        <span flex-1 />
        <button type="button" text-sm tabular-nums :aria-label="t('souq.stories.speed')" dir="ltr" @click="changeSpeed">
          {{ speed.toFixed(1) }}x
        </button>
        <button type="button" :aria-label="muted ? t('souq.stories.unmute') : t('souq.stories.mute')" @click="muted = !muted">
          <span :class="muted ? 'i-ri:volume-mute-line' : 'i-ri:volume-up-line'" text-xl block aria-hidden="true" />
        </button>
        <NuxtLink :to="getStatusRoute(status)" :aria-label="t('souq.stories.open_post')">
          <span i-ri:more-fill text-xl block aria-hidden="true" />
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
