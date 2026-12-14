<script setup lang="ts">
import type { mastodon } from 'masto'
import { toggleFollowAccount, useRelationship } from '~/composables/masto/relationship'

/*
 * Author of a story (SUQ mockup, ClipAuthor): 26px avatar, handle (14px
 * bold), a "Follow" pill (26px high) and the text of the story, 3 lines next
 * to the video (`side`) or 2 lines over it (`overlay`).
 */
const { status, variant = 'side' } = defineProps<{
  status: mastodon.v1.Status
  variant?: 'side' | 'overlay'
}>()

const { t } = useI18n()
const account = computed(() => status.account)
const isSelf = useSelfAccount(() => account.value)
const relationship = computed(() => currentUser.value ? useRelationship(account.value).value : undefined)
const following = computed(() => !!(relationship.value?.following || relationship.value?.requested))
const overlay = computed(() => variant === 'overlay')
const caption = computed(() => htmlToText(status.content).trim())

function follow() {
  if (!checkLogin() || !relationship.value)
    return
  toggleFollowAccount(relationship.value, account.value)
}
</script>

<template>
  <div :class="overlay ? 'max-w-540px pe-8px' : 'w-full'" data-testid="souq-story-author">
    <div flex items-center gap-8px>
      <NuxtLink :to="getAccountRoute(account)" flex items-center gap-8px min-w-0>
        <AccountAvatar
          :account="account"
          w-26px h-26px shrink-0 rounded-full ring-1
          :class="overlay ? 'ring-$c-overlay-ring' : 'ring-$c-border'"
        />
        <span truncate text-14px font-bold leading-20px :class="overlay ? 'text-$c-overlay-text' : 'text-base'" dir="ltr">{{ getSouqRegionPrefix(account) ? getSouqHandle(account) : account.acct.split('@')[0] }}</span>
      </NuxtLink>
      <button
        v-if="!isSelf"
        type="button"
        btn-base h-26px shrink-0 rounded-full px-14px text-12px font-semibold leading-none transition
        :class="following
          ? (overlay ? 'border border-$c-primary bg-$c-overlay-scrim text-primary hover:bg-$c-primary hover:text-on-primary' : 'border border-$c-primary bg-transparent text-primary hover:bg-$c-primary hover:text-on-primary')
          : 'bg-$c-primary text-on-primary hover:brightness-110'"
        :aria-pressed="following"
        data-testid="souq-story-follow"
        @click.stop="follow"
      >
        {{ following ? t('account.following') : t('account.follow') }}
      </button>
    </div>
    <p
      v-if="caption"
      mt-8px text-14px leading-20px dir="auto"
      :class="overlay ? 'line-clamp-2 text-$c-overlay-text-muted' : 'line-clamp-3 text-secondary'"
    >
      {{ caption }}
    </p>
  </div>
</template>
