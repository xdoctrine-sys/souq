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
// SUQ: the name reads `q/أبو خالد`, `q` being the region letter of the author's server.
const souqPrefix = computed(() => getSouqRegionPrefix(status.account))
const statusRoute = computed(() => getStatusRoute(status))
const createdAt = useFormattedDateTime(() => status.createdAt)
const timeAgoOptions = useTimeAgoOptions(true)
const timeago = useTimeAgo(() => status.createdAt, timeAgoOptions)
</script>

<template>
  <div flex min-h-32px items-center justify-between gap-4px text-12px data-testid="status-feed-meta">
    <div flex min-w-0 flex-wrap items-center gap-4px>
      <AccountHoverWrapper :account="status.account">
        <NuxtLink :to="getAccountRoute(status.account)" flex min-w-0 items-center gap-4px hover:underline>
          <AccountAvatar :account="status.account" h-24px w-24px shrink-0 />
          <span dir="ltr" flex min-w-0 items-center pe-6px font-semibold text-base data-testid="status-feed-name">
            <span v-if="souqPrefix" shrink-0>{{ souqPrefix }}/</span>
            <bdi truncate>
              <AccountDisplayName
                :account="status.account"
                :hide-emojis="getPreferences(userSettings, 'hideUsernameEmojis')"
              />
            </bdi>
          </span>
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
    <div flex shrink-0 items-center gap-4px>
      <AccountFollowButton :account="status.account" compact />
      <StatusActionsMore v-if="actions" :status="status" />
    </div>
  </div>
</template>
