<script setup lang="ts">
import type { mastodon } from 'masto'

/**
 * SUQ: the credit bar of a post in the Rivage post column. 24px avatar, name,
 * "•", time ago; on the right the white "Join" pill (follow the author) and "⋯".
 */
const { status, actions = true } = defineProps<{
  status: mastodon.v1.Status
  actions?: boolean
}>()

const userSettings = useUserSettings()
const statusRoute = computed(() => getStatusRoute(status))
const createdAt = useFormattedDateTime(() => status.createdAt)
const timeAgoOptions = useTimeAgoOptions(true)
const timeago = useTimeAgo(() => status.createdAt, timeAgoOptions)
</script>

<template>
  <div flex min-h-8 items-center justify-between gap-1 mb-1 mt--1 text-12px data-testid="status-feed-meta">
    <div flex min-w-0 flex-wrap items-center gap-1>
      <AccountHoverWrapper :account="status.account">
        <NuxtLink :to="getAccountRoute(status.account)" flex min-w-0 items-center gap-1 hover:underline>
          <AccountAvatar :account="status.account" h-6 w-6 shrink-0 />
          <AccountDisplayName
            :account="status.account"
            :hide-emojis="getPreferences(userSettings, 'hideUsernameEmojis')"
            truncate pe-1.5 font-semibold text-base
          />
        </NuxtLink>
      </AccountHoverWrapper>
      <template v-if="!getPreferences(userSettings, 'zenMode')">
        <span text-secondary aria-hidden="true">•</span>
        <StatusVisibilityIndicator v-if="status.visibility !== 'public'" :status="status" text-secondary />
        <CommonTooltip :content="createdAt">
          <NuxtLink :to="statusRoute" :title="status.createdAt" ws-nowrap text-secondary hover:underline @click="cacheStatus(status)">
            <time :datetime="status.createdAt">{{ timeago }}</time>
          </NuxtLink>
        </CommonTooltip>
        <StatusEditIndicator :status="status" inline text-secondary />
      </template>
    </div>
    <div flex shrink-0 items-center gap-1>
      <AccountFollowButton :account="status.account" compact />
      <StatusActionsMore v-if="actions" :status="status" />
    </div>
  </div>
</template>
