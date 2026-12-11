<script setup lang="ts">
import type { SouqFilters } from '~/composables/souq/filters'
import { souqListingsPaginator } from '~/composables/souq/api'
import {
  parseSouqFilters,
  sanitizeSouqFilters,
  souqFilterableAttributes,
  souqFiltersToRouteQuery,
  souqListingsQuery,
  souqLocationCodes,
} from '~/composables/souq/filters'
import { useSouqSchema, useSouqTaxonomy } from '~/composables/souq/taxonomy'

/*
 * Listings tab of a market or a category page (T14): the listing search of
 * T12, shown with Elk's status list. The filters live in the page URL; the
 * list is rebuilt when they change and follows the `Link` header (signed
 * cursor) for the infinite scroll.
 */
const { market, category } = defineProps<{
  market?: string
  category?: string
}>()

const route = useRoute()
const router = useRouter()
const { client } = useMasto()
const { taxonomy } = useSouqTaxonomy()
const { schema, unavailable, pending } = useSouqSchema(() => category)

const attributes = computed(() => souqFilterableAttributes(schema.value?.attributes ?? []))
const locations = computed(() => taxonomy.value?.locations ?? [])

const filters = computed(() => sanitizeSouqFilters(
  parseSouqFilters(route.query),
  attributes.value,
  taxonomy.value ? souqLocationCodes(locations.value) : undefined,
))

const query = computed(() => souqListingsQuery({ market, category }, filters.value))
// The attribute filters of the URL are only known valid once the schema is in.
const ready = computed(() => isHydrated.value && (!category || !pending.value))
const paginator = computed(() => ready.value ? souqListingsPaginator(client.value, query.value) : undefined)

function apply(next: SouqFilters) {
  router.replace({ query: souqFiltersToRouteQuery(next, route.query) })
}
</script>

<template>
  <div>
    <SouqFilterPanel
      :filters="filters"
      :attributes="attributes"
      :locations="locations"
      :attributes-hint="!category"
      :schema-unavailable="unavailable"
      @apply="apply"
    />
    <TimelinePaginator
      v-if="paginator"
      :key="query"
      :paginator="paginator"
      context="public"
      end-message="souq.browse.no_listings"
    />
    <TimelineSkeleton v-else />
  </div>
</template>
