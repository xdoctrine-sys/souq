<script setup lang="ts">
import type { mastodon } from 'masto'
import { SOUQ_STORY_PINNED_LIMIT } from '~/composables/souq/stories'

/*
 * Author side of a story (SUQ mockup): avatar, name, Follow, the text of the
 * story, then "Pinned": the posts the author pinned on their page (up to 6),
 * with "See all" to their profile.
 */
const { status, overlay = false } = defineProps<{
  status: mastodon.v1.Status
  /** Drawn over the video (narrow screens): light text, no pinned strip. */
  overlay?: boolean
}>()

const { t } = useI18n()
const { client } = useMasto()
const account = computed(() => status.account)

const { data: pinned } = useAsyncData(
  () => `souq-story-pinned:${account.value.id}`,
  async () => {
    const page = await client.value.v1.accounts.$select(account.value.id).statuses.list({ pinned: true, limit: SOUQ_STORY_PINNED_LIMIT }).values().next()
    return (page.value ?? []).slice(0, SOUQ_STORY_PINNED_LIMIT)
  },
  { server: false, immediate: !overlay, default: () => [] as mastodon.v1.Status[], watch: [account] },
)

function cover(post: mastodon.v1.Status) {
  return post.mediaAttachments[0]?.previewUrl || undefined
}

function excerpt(post: mastodon.v1.Status) {
  return post.souqListing?.title || htmlToText(post.content).trim()
}
</script>

<template>
  <div flex="~ col gap3" data-testid="souq-story-author">
    <div flex items-center gap3>
      <NuxtLink :to="getAccountRoute(account)" flex items-center gap3 min-w-0>
        <AccountAvatar :account="account" w-10 h-10 shrink-0 />
        <AccountDisplayName :account="account" font-bold text-lg line-clamp-1 />
      </NuxtLink>
      <AccountFollowButton :account="account" />
    </div>
    <div v-if="status.content" line-clamp-4 dir="auto" :class="overlay ? 'text-white/85' : 'text-secondary'">
      <ContentRich :content="status.content" :emojis="status.emojis" :markdown="false" />
    </div>

    <section v-if="!overlay && pinned.length" border-t border-base pt3 data-testid="souq-story-pinned">
      <div flex items-center justify-between mb2>
        <h3 flex items-center gap2 font-bold>
          <span i-ri:pushpin-line aria-hidden="true" />
          {{ t('souq.stories.pinned') }}
        </h3>
        <NuxtLink :to="getAccountRoute(account)" text-primary text-sm flex items-center gap1>
          {{ t('souq.stories.see_all') }}
          <span i-ri:arrow-right-s-line class="rtl-flip" aria-hidden="true" />
        </NuxtLink>
      </div>
      <ul grid grid-cols-3 gap2>
        <li v-for="post in pinned" :key="post.id">
          <NuxtLink
            :to="getStatusRoute(post)"
            relative block rounded-lg overflow-hidden border border-base bg-code
            style="aspect-ratio: 3 / 4"
          >
            <img v-if="cover(post)" :src="cover(post)" alt="" absolute inset-0 w-full h-full object-cover loading="lazy">
            <span
              absolute inset-x-0 bottom-0 px2 py1 text-xs font-medium line-clamp-1 dir="auto"
              :class="cover(post) ? 'text-white' : ''"
              :style="cover(post) ? 'background: linear-gradient(to top, rgb(0 0 0 / 0.7), transparent)' : ''"
            >{{ excerpt(post) }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>
