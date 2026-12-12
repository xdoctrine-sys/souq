<script setup lang="ts">
import type { mastodon } from 'masto'
import type { SouqCategoryNode } from '~/types/souq'
import { souqDisplayName } from '~/composables/souq/listing'
import { souqBrowsePath, useSouqTaxonomy } from '~/composables/souq/taxonomy'

/**
 * Rivage right column, "Discover": the SUQ categories of the server, written
 * q/<Category> (q for Qatar), each opening its category page. Categories whose
 * hashtag is trending on the server right now come first. "See more" opens the
 * markets. Trends are fetched again every few minutes and when the tab comes back.
 */
const SHOWN = 4
const REFRESH_MS = 5 * 60 * 1000
const NOT_ALNUM = /[^\p{L}\p{N}]/gu

const { client } = useMasto()
const { locale } = useI18n()
const { taxonomy } = useSouqTaxonomy()

const trending = ref<string[]>([])

const normalize = (s: string) => s.toLowerCase().replace(NOT_ALNUM, '')

const rows = computed(() => {
  const categories: SouqCategoryNode[] = taxonomy.value?.categories ?? []
  const rank = (c: SouqCategoryNode) => {
    const i = trending.value.indexOf(normalize(c.code))
    return i === -1 ? Number.POSITIVE_INFINITY : i
  }
  return Array.from(categories, (c, i) => ({ c, i, r: rank(c) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, SHOWN)
    .map(({ c }) => ({
      code: c.code,
      name: souqDisplayName(c, locale.value) ?? c.code,
      to: souqBrowsePath(`/categories/${encodeURIComponent(c.code)}`),
    }))
})
const moreTo = computed(() => souqBrowsePath('/markets'))

async function loadTrends() {
  try {
    const tags: mastodon.v1.Tag[] = await client.value.v1.trends.tags.list({ limit: 20 })
    trending.value = tags.map(t => normalize(t.name))
  }
  catch {
    // keep the last ranking
  }
}

onMounted(loadTrends)
useIntervalFn(loadTrends, REFRESH_MS)
const visibility = useDocumentVisibility()
watch(visibility, v => v === 'visible' && loadTrends())
</script>

<template>
  <SouqAsidePanel
    v-if="rows.length"
    :title="$t('souq.aside.discover')"
    more
    :more-to="moreTo"
    data-testid="aside-discover"
  >
    <ul mt-4px flex="~ col">
      <li v-for="row in rows" :key="row.code">
        <NuxtLink :to="row.to" flex items-center gap-8px rounded-md py-4px text-14px leading-20px text-soft hover:bg-active>
          <span flex h-16px w-16px shrink-0 items-center justify-center rounded-full bg-chip text-11px font-semibold text-base aria-hidden="true">
            {{ row.name.charAt(0).toUpperCase() }}
          </span>
          <span truncate>q/{{ row.name }}</span>
        </NuxtLink>
      </li>
    </ul>
  </SouqAsidePanel>
</template>
