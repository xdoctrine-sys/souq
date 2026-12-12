<script setup lang="ts">
import type { mastodon } from 'masto'

/*
 * Buttons on the side of a story (SUQ mockup): like, comment, bookmark and
 * share (a Mastodon boost), each with its count. They are the status' own
 * actions (useStatusActions), so a like here is a like everywhere.
 */
const props = defineProps<{
  status: mastodon.v1.Status
}>()

const { t, locale } = useI18n()
const { status, isLoading, canReblog, toggleFavourite, toggleBookmark, toggleReblog } = useStatusActions({ status: props.status })

const compact = computed(() => new Intl.NumberFormat(locale.value, { notation: 'compact', maximumFractionDigits: 1 }))
function count(value: number | undefined) {
  return value ? compact.value.format(value) : ''
}

function comment() {
  if (!checkLogin())
    return
  navigateToStatus({ status: status.value, focusReply: true })
}
</script>

<template>
  <div flex="~ col gap5" items-center text-white xl:text-base data-testid="souq-story-actions">
    <button
      type="button" flex="~ col" items-center gap1
      :aria-label="t(status.favourited ? 'action.favourited' : 'action.favourite')"
      :aria-pressed="!!status.favourited"
      :disabled="isLoading.favourited"
      @click="toggleFavourite()"
    >
      <span :class="status.favourited ? 'i-ri:heart-3-fill text-rose' : 'i-ri:heart-3-fill'" text-3xl aria-hidden="true" />
      <span text-sm font-medium>{{ count(status.favouritesCount) }}</span>
    </button>
    <button type="button" flex="~ col" items-center gap1 :aria-label="t('action.reply')" @click="comment">
      <span i-ri:chat-3-fill text-3xl aria-hidden="true" />
      <span text-sm font-medium>{{ count(status.repliesCount) }}</span>
    </button>
    <button
      type="button" flex="~ col" items-center gap1
      :aria-label="t(status.bookmarked ? 'action.bookmarked' : 'action.bookmark')"
      :aria-pressed="!!status.bookmarked"
      :disabled="isLoading.bookmarked"
      @click="toggleBookmark()"
    >
      <span :class="status.bookmarked ? 'i-ri:bookmark-fill text-yellow' : 'i-ri:bookmark-fill'" text-3xl aria-hidden="true" />
    </button>
    <button
      type="button" flex="~ col" items-center gap1
      :aria-label="t(status.reblogged ? 'action.boosted' : 'action.boost')"
      :aria-pressed="!!status.reblogged"
      :disabled="isLoading.reblogged || !canReblog"
      @click="toggleReblog()"
    >
      <span :class="status.reblogged ? 'i-ri:share-forward-fill text-green' : 'i-ri:share-forward-fill'" text-3xl aria-hidden="true" />
      <span text-sm font-medium>{{ count(status.reblogsCount) }}</span>
    </button>
  </div>
</template>
