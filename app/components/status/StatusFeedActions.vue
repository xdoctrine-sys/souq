<script setup lang="ts">
import type { mastodon } from 'masto'

/**
 * SUQ: the action bar of a post in the Rivage post column, as the template
 * draws it: the vote pill (up = favourite, with its count), comments (reply),
 * Share (boost or quote) and Award. Downvote and Award are not offered yet.
 */
const props = defineProps<{
  status: mastodon.v1.Status
}>()

const { t } = useI18n()
const userSettings = useUserSettings()
const { formatHumanReadableNumber } = useHumanReadableNumber()

const {
  status,
  isLoading,
  canReblog,
  canQuote,
  toggleFavourite,
  toggleReblog,
  composeWithQuote,
} = useStatusActions({ status: props.status })

const hideFavoriteCount = computed(() => getPreferences(userSettings.value, 'hideFavoriteCount'))
const hideReplyCount = computed(() => getPreferences(userSettings.value, 'hideReplyCount'))

function reply() {
  if (!checkLogin())
    return
  navigateToStatus({ status: status.value, focusReply: true })
}
</script>

<template>
  <div flex min-h-12 flex-wrap items-center gap-1 pt-1 data-testid="status-feed-actions">
    <!-- vote pill -->
    <div flex items-center rounded-full bg-sunken>
      <button
        type="button"
        class="status-feed-vote"
        :class="status.favourited ? 'text-primary' : 'text-soft'"
        :aria-pressed="!!status.favourited"
        :aria-label="t('souq.feed.upvote')"
        :disabled="isLoading.favourited"
        @click="toggleFavourite()"
      >
        <span :class="status.favourited ? 'i-rivage:arrow-up-fill' : 'i-rivage:arrow-up'" text-18px aria-hidden="true" />
      </button>
      <span
        min-w-9 text-center text-12px font-semibold tabular-nums
        :class="status.favourited ? 'text-primary' : 'text-base'"
      >{{ hideFavoriteCount ? '' : formatHumanReadableNumber(status.favouritesCount) }}</span>
      <SouqSoon>
        <button type="button" class="status-feed-vote" text-soft :aria-label="t('souq.feed.downvote')">
          <span i-rivage:arrow-down text-18px aria-hidden="true" />
        </button>
      </SouqSoon>
    </div>

    <!-- comments -->
    <button
      type="button"
      class="status-feed-action"
      :aria-label="t('souq.feed.comments', status.repliesCount, { named: { v: status.repliesCount } })"
      @click="reply"
    >
      <span i-rivage:comment text-20px aria-hidden="true" />
      <span v-if="!hideReplyCount">{{ formatHumanReadableNumber(status.repliesCount) }}</span>
    </button>

    <!-- share: boost or quote (copy link and system share stay in "⋯") -->
    <CommonDropdown placement="bottom-start">
      <button type="button" class="status-feed-action" :class="status.reblogged ? 'text-green' : ''">
        <span i-rivage:share text-20px aria-hidden="true" />
        <span hidden md:inline>{{ t('souq.feed.share') }}</span>
      </button>
      <template #popper>
        <div flex="~ col">
          <CommonDropdownItem
            is="button"
            :text="status.reblogged ? $t('action.boosted') : $t('action.boost')"
            :icon="status.reblogged ? 'i-ri:repeat-fill' : 'i-ri:repeat-line'"
            :class="status.reblogged ? 'text-green' : ''"
            :disabled="isLoading.reblogged || !canReblog"
            @click="toggleReblog()"
          />
          <CommonDropdownItem
            is="button"
            :text="$t('action.quote')"
            icon="i-ri:double-quotes-l"
            :disabled="!canQuote"
            @click="composeWithQuote()"
          />
        </div>
      </template>
    </CommonDropdown>

    <!-- award -->
    <SouqSoon>
      <button type="button" class="status-feed-action">
        <span i-rivage:spark text-20px aria-hidden="true" />
        <span hidden md:inline>{{ t('souq.feed.award') }}</span>
      </button>
    </SouqSoon>
  </div>
</template>

<style>
.status-feed-vote {
  --at-apply: 'flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-active';
}
.status-feed-action {
  --at-apply: 'flex h-8 items-center gap-1.5 rounded-full px-2.5 text-12px font-semibold text-soft transition-colors hover:bg-active';
}
</style>
