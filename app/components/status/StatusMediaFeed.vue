<script setup lang="ts">
import type { mastodon } from 'masto'

/**
 * SUQ: a post's media in the Rivage post column (template ImageCard, GalleryCard,
 * VideoCard). One landscape picture sits centred on a blurred copy of itself; an
 * upright picture or video sits centred in a black landscape frame; several
 * pictures are a carousel with arrows, dots and a "1/3" counter. Each attachment
 * is still an Elk StatusAttachment, so the viewer, ALT and data saving all stay.
 */
const { attachments, isPreview = false } = defineProps<{
  attachments: mastodon.v1.MediaAttachment[]
  isPreview?: boolean
}>()

const { t } = useI18n()
const index = ref(0)
const count = computed(() => attachments.length)
const current = computed(() => attachments[Math.min(index.value, count.value - 1)]!)

function go(step: number) {
  index.value = (index.value + step + count.value) % count.value
}

function aspectOf(attachment: mastodon.v1.MediaAttachment) {
  return attachment.meta?.original?.aspect || attachment.meta?.small?.aspect || 4 / 3
}

const upright = computed(() => aspectOf(current.value) < 1)
const isVisual = computed(() => current.value.type === 'image' || current.value.type === 'gifv')
</script>

<template>
  <!-- several pictures: the template's gallery -->
  <div v-if="count > 1" class="group" relative of-hidden rounded-8px bg-sunken data-testid="status-feed-gallery">
    <div aspect="4/3" w-full flex items-center justify-center>
      <StatusAttachment
        :key="current.id"
        :attachment="current"
        :attachments="attachments"
        :is-preview="isPreview"
        class="status-feed-cover"
        h-full w-full
      />
    </div>
    <button
      type="button"
      class="status-feed-gallery-arrow"
      inset-is-8px
      :aria-label="t('souq.feed.image_previous')"
      @click.stop="go(-1)"
    >
      <span i-rivage:left text-20px class="rtl-flip" aria-hidden="true" />
    </button>
    <button
      type="button"
      class="status-feed-gallery-arrow"
      inset-ie-8px
      :aria-label="t('souq.feed.image_next')"
      @click.stop="go(1)"
    >
      <span i-rivage:right text-20px class="rtl-flip" aria-hidden="true" />
    </button>
    <div absolute inset-x-0 bottom-8px flex justify-center gap-6px>
      <button
        v-for="(item, i) in attachments"
        :key="item.id"
        type="button"
        :aria-label="t('souq.feed.image_n', [i + 1])"
        :aria-current="i === index"
        h-6px rounded-full transition-all
        :class="i === index ? 'w-16px bg-white' : 'w-6px bg-white/60 hover:bg-white/85'"
        @click.stop="index = i"
      />
    </div>
    <span absolute top-8px inset-ie-8px rounded-full bg-black:60 px-8px py-2px text-12px font-semibold text-white>
      {{ index + 1 }}/{{ count }}
    </span>
  </div>

  <!-- upright picture or video: centred in a black landscape frame -->
  <div v-else-if="upright" of-hidden rounded-16px bg-black data-testid="status-feed-upright" style="aspect-ratio: 695 / 530">
    <div mx-auto h-full of-hidden rounded-4px :style="{ aspectRatio: aspectOf(current) }">
      <StatusAttachment :attachment="current" :attachments="attachments" :is-preview="isPreview" class="status-feed-cover" h-full w-full />
    </div>
  </div>

  <!-- one landscape picture: centred on a blurred copy of itself -->
  <div v-else-if="isVisual" relative of-hidden rounded-8px bg-black data-testid="status-feed-image">
    <img
      :src="current.previewUrl || current.url || undefined"
      alt=""
      aria-hidden="true"
      absolute inset-0 h-full w-full scale-110 object-cover op-70 blur-2xl
      draggable="false"
    >
    <div relative px-64px :style="{ aspectRatio: aspectOf(current) }">
      <StatusAttachment :attachment="current" :attachments="attachments" :is-preview="isPreview" class="status-feed-cover status-feed-contain" h-full w-full />
    </div>
  </div>

  <!-- one landscape video: full width, rounded -->
  <div v-else of-hidden rounded-16px data-testid="status-feed-video">
    <StatusAttachment :attachment="current" :attachments="attachments" :is-preview="isPreview" class="status-feed-cover" w-full />
  </div>
</template>

<style>
.status-feed-gallery-arrow {
  --at-apply: 'absolute top-1/2 grid h-32px w-32px -translate-y-1/2 place-items-center rounded-full bg-black:55 text-white op-0 transition-opacity hover:bg-black:70 group-hover:op-100 focus-visible:op-100';
}

/* the media fills its frame exactly (the frame carries the ratio) */
.status-feed-cover,
.status-feed-cover > button,
.status-feed-cover img,
.status-feed-cover video {
  width: 100%;
  height: 100%;
}
.status-feed-cover img,
.status-feed-cover video {
  border-radius: 0;
}
.status-feed-contain img {
  object-fit: contain;
}
</style>
