<script setup lang="ts">
import type { mastodon } from 'masto'

/**
 * Rivage right column, "Discover": the server's trending hashtags (Mastodon ranks them
 * from recent use across the server), four shown, "See more" opening Explore › Hashtags.
 * Fetched again every few minutes and when the tab comes back into view.
 */
const SHOWN = 4
const REFRESH_MS = 5 * 60 * 1000

const { client } = useMasto()

const tags = ref<mastodon.v1.Tag[]>([])
const rows = computed(() => tags.value.slice(0, SHOWN))
const moreTo = computed(() => `/${currentServer.value}/explore/tags`)

async function load() {
  try {
    tags.value = await client.value.v1.trends.tags.list({ limit: SHOWN })
  }
  catch {
    // keep what is already shown
  }
}

onMounted(load)
useIntervalFn(load, REFRESH_MS)
const visibility = useDocumentVisibility()
watch(visibility, v => v === 'visible' && load())
</script>

<template>
  <SouqAsidePanel
    v-if="tags.length"
    :title="$t('souq.aside.discover')"
    more
    :more-to="moreTo"
    data-testid="aside-discover"
  >
    <ul mt-1 flex="~ col">
      <li v-for="tag in rows" :key="tag.name">
        <NuxtLink :to="getTagRoute(tag.name)" flex items-center gap-2 rounded-md py-1 text-14px leading-5 text-soft hover:bg-active>
          <span flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-chip text-11px font-semibold text-base aria-hidden="true">
            {{ tag.name.charAt(0).toUpperCase() }}
          </span>
          <span truncate>#{{ tag.name }}</span>
        </NuxtLink>
      </li>
    </ul>
  </SouqAsidePanel>
</template>
