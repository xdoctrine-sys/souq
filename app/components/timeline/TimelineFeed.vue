<script setup lang="ts">
import type { mastodon } from 'masto'
import type { TimelineSort } from './TimelineSortBar.vue'
import { useSouqRegion } from '~/composables/souq/region'

/**
 * SUQ: a timeline drawn as the Rivage post column, with its sort bar on top.
 * "Best" and "New" show the timeline itself (chronological, as the server sends
 * it); "Popular" shows the server's trending posts.
 */
const props = defineProps<{
  paginator: mastodon.Paginator<mastodon.v1.Status[], mastodon.rest.v1.ListAccountStatusesParams>
  stream?: mastodon.streaming.Subscription
  context?: mastodon.v2.FilterContext
  followedTags?: mastodon.v1.Tag[]
  preprocess?: (items: mastodon.v1.Status[]) => mastodon.v1.Status[]
}>()

const sort = ref<TimelineSort>('best')
const route = useRoute()
const { serverLabel } = useSouqRegion()
// The Local tab carries a line above its list, as in the template ("Around Qatar")
const isLocal = computed(() => route.path.endsWith('/public/local'))
const { client } = useMasto()

// Created on first use only, and kept, so going back and forth does not reload it.
const trending = shallowRef<mastodon.Paginator<mastodon.v1.Status[], mastodon.rest.v1.ListAccountStatusesParams>>()
watch(sort, (value) => {
  if (value === 'hot' && !trending.value)
    trending.value = client.value.v1.trends.statuses.list() as typeof props.paginator
})
</script>

<template>
  <!-- SUQ: the 8px side margin of the Rivage shell on phones; from md the layout gives the room -->
  <div px-8px md:px-0>
    <TimelineSortBar v-model="sort" />
    <p v-if="isLocal && isHydrated" px-8px pb-4px pt-8px text-16px leading-20px font-semibold text-base data-testid="timeline-feed-heading">
      {{ $t('souq.feed.local_heading', [serverLabel]) }}
    </p>
    <!-- kept mounted: a Mastodon paginator cannot be read twice from the start -->
    <div v-show="sort !== 'hot'">
      <TimelinePaginator v-bind="props" layout="feed" />
    </div>
    <TimelinePaginator v-if="sort === 'hot' && trending" key="hot" :paginator="trending" context="public" layout="feed" />
  </div>
</template>
