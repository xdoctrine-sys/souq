<script setup lang="ts">
import type { CommonRouteTabOption } from '#shared/types'
import { findSouqCategory } from '~/composables/souq/filters'
import { souqDisplayName } from '~/composables/souq/listing'
import { souqBrowsePath, useSouqTaxonomy } from '~/composables/souq/taxonomy'

/*
 * Category page (T14): breadcrumb, subcategories, then the Listings tab (with
 * the filters of the category schema) and the Discussions tab.
 */
definePageMeta({
  name: 'souq-category',
})

const { t, locale } = useI18n()
const route = useRoute()
const code = computed(() => route.params.category as string)
const { taxonomy, error, pending } = useSouqTaxonomy()
const found = computed(() => taxonomy.value ? findSouqCategory(taxonomy.value.categories, code.value) : undefined)
const name = computed(() => found.value ? souqDisplayName(found.value.category, locale.value) : code.value)

useHydratedHead({
  title: () => name.value ?? t('souq.browse.categories'),
})

const base = computed(() => souqBrowsePath(`/categories/${encodeURIComponent(code.value)}`))
const tabs = computed<CommonRouteTabOption[]>(() => [
  { name: 'listings', to: { path: base.value, query: route.query }, display: t('souq.browse.tab_listings') },
  { name: 'discussions', to: { path: `${base.value}/discussions`, query: route.query }, display: t('souq.browse.tab_discussions') },
])
</script>

<template>
  <MainContent back>
    <template #title>
      <MainTitle icon="i-ri:price-tag-3-line">
        {{ name }}
      </MainTitle>
    </template>

    <template v-if="found" #header>
      <CommonRouteTabs replace :options="tabs" />
    </template>

    <p v-if="error" p5 text-secondary text-center>
      {{ t('souq.browse.load_error') }}
    </p>
    <TimelineSkeleton v-else-if="pending || !taxonomy" />
    <p v-else-if="!found" p5 text-secondary text-center data-testid="souq-not-found">
      {{ t('souq.browse.category_not_found') }}
    </p>
    <template v-else>
      <div flex="~ gap2 wrap" items-center justify-between px4 pt3>
        <nav text-sm text-secondary data-testid="souq-breadcrumb">
          <template v-for="ancestor in found.ancestors" :key="ancestor.code">
            <NuxtLink :to="souqBrowsePath(`/categories/${encodeURIComponent(ancestor.code)}`)" hover:underline>
              {{ souqDisplayName(ancestor, locale) }}
            </NuxtLink>
            <span mx1 aria-hidden="true">/</span>
          </template>
          <span>{{ name }}</span>
        </nav>
        <SouqPublishButton :category="code" />
      </div>
      <SouqCategoryChips :categories="found.category.children ?? []" :title="t('souq.browse.categories')" />
      <NuxtPage />
    </template>
  </MainContent>
</template>
