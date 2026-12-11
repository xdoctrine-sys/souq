<script setup lang="ts">
import type { CommonRouteTabOption } from '#shared/types'
import { findSouqMarket } from '~/composables/souq/filters'
import { souqDisplayName } from '~/composables/souq/listing'
import { souqBrowsePath, useSouqTaxonomy } from '~/composables/souq/taxonomy'

/*
 * Market page (T14): the market categories, then two tabs, Listings (search)
 * and Discussions (T16 feed), as child pages.
 */
definePageMeta({
  name: 'souq-market',
})

const { t, locale } = useI18n()
const route = useRoute()
const code = computed(() => route.params.market as string)
const { taxonomy, error, pending } = useSouqTaxonomy()
const market = computed(() => findSouqMarket(taxonomy.value, code.value))
const name = computed(() => market.value ? souqDisplayName(market.value, locale.value) : code.value)

useHydratedHead({
  title: () => name.value ?? t('souq.browse.markets'),
})

const base = computed(() => souqBrowsePath(`/markets/${encodeURIComponent(code.value)}`))
const tabs = computed<CommonRouteTabOption[]>(() => [
  // The listing filters are kept when going back and forth between the tabs.
  { name: 'listings', to: { path: base.value, query: route.query }, display: t('souq.browse.tab_listings') },
  { name: 'discussions', to: { path: `${base.value}/discussions`, query: route.query }, display: t('souq.browse.tab_discussions') },
])
</script>

<template>
  <MainContent back>
    <template #title>
      <MainTitle icon="i-ri:store-2-line">
        {{ name }}
      </MainTitle>
    </template>

    <template v-if="market" #header>
      <CommonRouteTabs replace :options="tabs" />
    </template>

    <p v-if="error" p5 text-secondary text-center>
      {{ t('souq.browse.load_error') }}
    </p>
    <TimelineSkeleton v-else-if="pending || !taxonomy" />
    <p v-else-if="!market" p5 text-secondary text-center data-testid="souq-not-found">
      {{ t('souq.browse.market_not_found') }}
    </p>
    <template v-else>
      <div flex justify-end px4 pt3>
        <SouqPublishButton />
      </div>
      <SouqCategoryChips :categories="market.categories" :title="t('souq.browse.categories')" />
      <NuxtPage />
    </template>
  </MainContent>
</template>
