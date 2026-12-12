<script setup lang="ts">
import type { mastodon } from 'masto'

/**
 * Rivage right column, "Discover": the server's trending hashtags, four at rest
 * and the rest behind "See more".
 */
const SHOWN = 4

const { client } = useMasto()

const tags = ref<mastodon.v1.Tag[]>([])
const expanded = ref(false)
const rows = computed(() => expanded.value ? tags.value : tags.value.slice(0, SHOWN))

onMounted(async () => {
  try {
    tags.value = await client.value.v1.trends.tags.list({ limit: SHOWN * 2 })
  }
  catch {
    tags.value = []
  }
})
</script>

<template>
  <SouqAsidePanel
    v-if="tags.length"
    v-model:expanded="expanded"
    :title="$t('souq.aside.discover')"
    :more="tags.length > SHOWN"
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
