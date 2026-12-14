<script setup lang="ts">
import type { mastodon } from 'masto'
import { useSouqAsideRefresh } from '~/composables/souq/aside'

/**
 * Rivage right column, "Popular today": the three posts trending on the server,
 * numbered, each its listing title (or the first line of its text) over its
 * author. When the server has no trends yet, the most liked of the recent local
 * posts are used instead.
 */
const SHOWN = 3

const { client } = useMasto()
const statuses = ref<mastodon.v1.Status[]>([])

async function mostLikedLocal(): Promise<mastodon.v1.Status[]> {
  const recent = await client.value.v1.timelines.public.list({ local: true, limit: 40 })
  return recent
    .filter(status => !status.reblog)
    .sort((a, b) => (b.favouritesCount + b.reblogsCount) - (a.favouritesCount + a.reblogsCount))
    .slice(0, SHOWN)
}

async function load() {
  try {
    const trending = await client.value.v1.trends.statuses.list({ limit: SHOWN })
    statuses.value = trending.length ? trending.slice(0, SHOWN) : await mostLikedLocal()
  }
  catch {
    // keep what is already shown
  }
}

useSouqAsideRefresh(load)

function label(status: mastodon.v1.Status) {
  const title = status.souqListing?.state !== 'hidden' ? status.souqListing?.title : undefined
  return title || htmlToText(status.content).split('\n').find(line => line.trim()) || status.spoilerText
}
</script>

<template>
  <SouqAsidePanel v-if="statuses.length" :title="$t('souq.aside.trending')" data-testid="aside-trending">
    <ol mt-4px flex="~ col" gap-4px>
      <li v-for="(status, i) in statuses" :key="status.id">
        <NuxtLink :to="getStatusRoute(status)" flex items-baseline gap-8px rounded-md py-4px hover:bg-active @click="cacheStatus(status)">
          <span w-12px shrink-0 text-12px font-semibold text-secondary>{{ i + 1 }}</span>
          <span min-w-0>
            <span block truncate text-14px leading-20px text-base dir="auto">{{ label(status) }}</span>
            <AccountDisplayName :account="status.account" block truncate text-12px leading-16px text-secondary />
          </span>
        </NuxtLink>
      </li>
    </ol>
  </SouqAsidePanel>
</template>
