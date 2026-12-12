<script setup lang="ts">
import type { mastodon } from 'masto'
import { formatSouqAmount } from '~/composables/souq/listing'
import { SOUQ_STORY_PINNED_LIMIT } from '~/composables/souq/stories'

/*
 * "Pinned" next to a story (SUQ mockup, PinnedGrid): the posts the author
 * pinned on their page, up to 6, as square cards (cover + title, price for a listing) in 3 columns, and "See
 * all" to their profile. Fetched once per author (cached by key).
 */
const { account } = defineProps<{
  account: mastodon.v1.Account
}>()

const { t, locale } = useI18n()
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

function price(post: mastodon.v1.Status) {
  const value = post.souqListing?.price
  if (!value)
    return undefined
  if (value.mode === 'free')
    return t('souq.listing.price.free')
  return value.amount && value.currency ? formatSouqAmount(value.amount, value.currency, locale.value) : undefined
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
    <div grid grid-cols-3 gap-6px>
      <NuxtLink
        v-for="post in pinned"
        :key="post.id"
        :to="getStatusRoute(post)"
        :title="title(post)"
        class="group bg-$c-bg-card"
        flex flex-col overflow-hidden rounded-8px border border-base
        data-testid="souq-story-pinned-card"
      >
        <span class="bg-$c-stage" relative block w-full overflow-hidden style="aspect-ratio: 1 / 1">
          <img v-if="cover(post)" :src="cover(post)" alt="" absolute inset-0 h-full w-full object-cover transition-transform duration-200 group-hover:scale-105 loading="lazy">
          <span v-else i-ri:file-text-line absolute inset-0 m-auto text-20px text-secondary aria-hidden="true" />
        </span>
        <span flex flex-col gap-1px px-6px py-5px text-start dir="auto">
          <span truncate text-11px font-semibold leading-14px text-base>{{ title(post) }}</span>
          <span v-if="price(post)" truncate text-10px font-semibold leading-12px text-primary>{{ price(post) }}</span>
        </span>
      </NuxtLink>
    </div>
  </section>
</template>
