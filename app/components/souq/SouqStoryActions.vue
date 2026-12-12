<script setup lang="ts">
import type { mastodon } from 'masto'

/*
 * Action column of a story (SUQ mockup, ActionColumn/ActionButton): like,
 * comments, bookmark, share (a Mastodon boost), each a 22/21px icon in a
 * 28px circle with its count under it (12px, semibold). `side` sits next to
 * the video, `overlay` on it (light, with a shadow). They are the status'
 * own actions (useStatusActions), so a like here is a like everywhere.
 */
const props = defineProps<{
  status: mastodon.v1.Status
  surface?: 'side' | 'overlay'
  commentsOpen?: boolean
}>()

const emit = defineEmits<{
  toggleComments: []
}>()

const { t } = useI18n()
const { status, isLoading, canReblog, toggleFavourite, toggleBookmark, toggleReblog } = useStatusActions({ status: props.status })

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const overlay = computed(() => props.surface === 'overlay')

const actions = computed(() => [
  {
    key: 'like',
    label: t(status.value.favourited ? 'action.favourited' : 'action.favourite'),
    count: status.value.favouritesCount,
    color: 'text-rose',
    hover: 'hover:text-rose',
    hoverBg: 'bg-rose/10',
    active: !!status.value.favourited,
    disabled: isLoading.value.favourited,
    onClick: () => toggleFavourite(),
  },
  {
    key: 'comments',
    label: t('action.reply'),
    count: status.value.repliesCount,
    color: 'text-primary',
    hover: 'hover:text-blue',
    hoverBg: 'bg-blue/10',
    active: !!props.commentsOpen,
    disabled: false,
    onClick: () => emit('toggleComments'),
  },
  {
    key: 'bookmark',
    label: t(status.value.bookmarked ? 'action.bookmarked' : 'action.bookmark'),
    count: undefined,
    color: 'text-yellow',
    hover: 'hover:text-yellow',
    hoverBg: 'bg-yellow/10',
    active: !!status.value.bookmarked,
    disabled: isLoading.value.bookmarked,
    onClick: () => toggleBookmark(),
  },
  {
    key: 'share',
    label: t(status.value.reblogged ? 'action.boosted' : 'action.boost'),
    count: status.value.reblogsCount,
    color: 'text-green',
    hover: 'hover:text-green',
    hoverBg: 'bg-green/10',
    active: !!status.value.reblogged,
    disabled: isLoading.value.reblogged || !canReblog.value,
    onClick: () => toggleReblog(),
  },
])
</script>

<template>
  <div flex="~ col" w-44px shrink-0 items-center gap-14px select-none data-testid="souq-story-actions">
    <button
      v-for="action in actions"
      :key="action.key"
      type="button"
      class="group"
      flex="~ col" items-center gap-2px cursor-pointer focus:outline-none
      :class="[action.hover, action.active ? action.color : overlay ? 'text-$c-overlay-text' : 'text-base']"
      :aria-label="action.label"
      :aria-pressed="action.key === 'comments' ? undefined : action.active"
      :aria-expanded="action.key === 'comments' ? action.active : undefined"
      :disabled="action.disabled"
      :data-testid="`souq-story-action-${action.key}`"
      @click.stop="action.onClick()"
    >
      <span flex items-center justify-center w-28px h-28px rounded-full transition-all duration-150 group-hover:scale-110 :elk-group-hover="action.hoverBg">
        <svg v-if="action.key === 'like'" w-22px h-22px transition-colors :class="overlay ? 'souq-story-shadow' : ''" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z" /></svg>
        <svg v-else-if="action.key === 'comments'" w-21px h-21px transition-colors :class="overlay ? 'souq-story-shadow' : ''" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.48 3 2 6.84 2 11.58c0 2.55 1.3 4.84 3.36 6.42-.14 1.32-.66 2.55-1.45 3.43-.17.19-.03.5.22.48 2.1-.15 4.02-.96 5.45-2.06.78.18 1.59.29 2.42.29 5.52 0 10-3.84 10-8.56C22 6.84 17.52 3 12 3Z" /></svg>
        <svg v-else-if="action.key === 'bookmark'" w-21px h-21px transition-colors :class="overlay ? 'souq-story-shadow' : ''" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 3h11A1.5 1.5 0 0 1 19 4.5v16.4a.6.6 0 0 1-.94.5L12 17.3l-6.06 4.1a.6.6 0 0 1-.94-.5V4.5A1.5 1.5 0 0 1 6.5 3Z" /></svg>
        <svg v-else w-21px h-21px transition-colors class="rtl-flip" :class="overlay ? 'souq-story-shadow' : ''" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 5.2v3.65C7.9 9.5 4.8 13.05 3.6 18.6c2.3-2.65 5.4-4 9.9-4v3.8l7.3-6.6-7.3-6.6Z" /></svg>
      </span>
      <span
        v-if="action.count !== undefined"
        text-12px font-semibold leading-14px
        :class="[overlay ? 'text-$c-overlay-text-muted souq-story-count-shadow' : 'text-secondary', action.active ? `!${action.color}` : '']"
      >{{ compact.format(action.count) }}</span>
    </button>
  </div>
</template>

<style scoped>
.souq-story-shadow {
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.65));
}
.souq-story-count-shadow {
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.8));
}
</style>
