<script setup lang="ts">
import type { mastodon } from 'masto'
import { SOUQ_STORY_PINNED_LIMIT } from '~/composables/souq/stories'

/*
 * "Pinned" next to a story (SUQ mockup, PinnedGrid): the posts the author
 * pinned on their page, up to 6, as 9:16 thumbnails in 3 columns, and "See
 * all" to their profile. Fetched once per author (cached by key).
 */
const { account } = defineProps<{
  account: mastodon.v1.Account
}>()

const { t } = useI18n()
const { client } = useMasto()

const { data: pinned } = useAsyncData(
  () => `souq-story-pinned:${account.id}`,
  async () => {
    const page = await client.value.v1.accounts.$select(account.id).statuses.list({ pinned: true, limit: SOUQ_STORY_PINNED_LIMIT }).values().next()
    return (page.value ?? []).slice(0, SOUQ_STORY_PINNED_LIMIT)
  },
  { server: false, default: () => [] as mastodon.v1.Status[] },
)

function cover(post: mastodon.v1.Status) {
  return post.mediaAttachments[0]?.previewUrl || undefined
}

function title(post: mastodon.v1.Status) {
  return post.souqListing?.title || htmlToText(post.content).trim()
}
</script>

<template>
  <section v-if="pinned.length" mt-14px w-full border-t border-base pt-12px data-testid="souq-story-pinned">
    <div mb-8px flex items-center justify-between gap-2>
      <span flex items-center gap-1 text-14px font-semibold text-base>
        <span i-ri:pushpin-line text-secondary aria-hidden="true" />
        <span>{{ t('souq.stories.pinned') }}</span>
      </span>
      <NuxtLink :to="getAccountRoute(account)" btn-text flex shrink-0 items-center gap-0.5 px-1.5 py-0.5 text-13px font-semibold>
        <span>{{ t('souq.stories.see_all') }}</span>
        <span i-ri:arrow-right-s-line class="rtl-flip" text-14px aria-hidden="true" />
      </NuxtLink>
    </div>
    <div grid grid-cols-3 gap-1>
      <NuxtLink
        v-for="post in pinned"
        :key="post.id"
        :to="getStatusRoute(post)"
        :title="title(post)"
        class="group"
        relative block w-full overflow-hidden rounded-8px border border-base bg-$c-stage
        style="aspect-ratio: 9 / 16"
      >
        <img v-if="cover(post)" :src="cover(post)" alt="" h-full w-full object-cover transition-transform duration-200 group-hover:scale-105 loading="lazy">
        <span
          class="text-$c-overlay-text" pointer-events-none absolute inset-x-0 bottom-0 truncate px-1.5 py-1 text-start text-10px font-semibold leading-tight dir="auto"
          style="background: linear-gradient(to top, var(--c-overlay-scrim), var(--c-overlay-scrim-soft) 55%, transparent)"
        >{{ title(post) }}</span>
      </NuxtLink>
    </div>
  </section>
</template>
