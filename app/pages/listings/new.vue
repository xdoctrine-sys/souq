<script setup lang="ts">
import type { mastodon } from 'masto'
import { useSouqTaxonomy } from '~/composables/souq/taxonomy'

/*
 * Listing publication page (T15): `/listings/new`, or
 * `/listings/new?category=cars` from a category page. Signed-in users only,
 * like the compose page.
 */
definePageMeta({
  name: 'souq-listing-new',
  middleware: 'auth',
})

const { t } = useI18n()
const route = useRoute()
const { taxonomy, error, pending } = useSouqTaxonomy()
const initialCategory = computed(() => typeof route.query.category === 'string' ? route.query.category : '')

useHydratedHead({
  title: () => t('souq.publish.page_title'),
})

async function published(status: mastodon.v1.Status) {
  cacheStatus(status, undefined, true)
  await navigateTo(getStatusRoute(status))
}
</script>

<template>
  <MainContent back>
    <template #title>
      <MainTitle icon="i-ri:price-tag-3-line">
        {{ t('souq.publish.page_title') }}
      </MainTitle>
    </template>

    <p v-if="error" p5 text-secondary text-center>
      {{ t('souq.browse.load_error') }}
    </p>
    <TimelineSkeleton v-else-if="pending || !taxonomy" />
    <SouqListingForm
      v-else
      :categories="taxonomy.categories"
      :locations="taxonomy.locations"
      :initial-category="initialCategory"
      @published="published"
    />
  </MainContent>
</template>
