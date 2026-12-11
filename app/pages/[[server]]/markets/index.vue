<script setup lang="ts">
import { souqDisplayName } from '~/composables/souq/listing'
import { souqBrowsePath, useSouqTaxonomy } from '~/composables/souq/taxonomy'

definePageMeta({
  name: 'souq-markets',
})

const { t, locale } = useI18n()
const { taxonomy, error, pending } = useSouqTaxonomy()

useHydratedHead({
  title: () => t('souq.browse.markets'),
})

function description(market: { descriptionEn: string | null, descriptionAr: string | null }) {
  return locale.value.toLowerCase().startsWith('ar')
    ? market.descriptionAr || market.descriptionEn
    : market.descriptionEn || market.descriptionAr
}
</script>

<template>
  <MainContent>
    <template #title>
      <MainTitle icon="i-ri:store-2-line">
        {{ t('souq.browse.markets') }}
      </MainTitle>
    </template>

    <div flex="~ gap2 wrap" items-center justify-between px4 py3 border="b base">
      <p text-secondary>
        {{ t('souq.browse.markets_description') }}
      </p>
      <SouqPublishButton />
    </div>
    <p v-if="error" p5 text-secondary text-center>
      {{ t('souq.browse.load_error') }}
    </p>
    <TimelineSkeleton v-else-if="pending || !taxonomy" />
    <p v-else-if="!taxonomy.markets.length" p5 text-secondary text-center>
      {{ t('souq.browse.markets_empty') }}
    </p>
    <ul v-else data-testid="souq-markets">
      <li v-for="market in taxonomy.markets" :key="market.code" border="b base">
        <NuxtLink :to="souqBrowsePath(`/markets/${encodeURIComponent(market.code)}`)" block px4 py3 hover:bg-active>
          <div font-bold text-lg>
            {{ souqDisplayName(market, locale) }}
          </div>
          <div v-if="description(market)" text-secondary text-sm>
            {{ description(market) }}
          </div>
          <div v-if="market.categories.length" text-secondary text-sm mt1 line-clamp-1>
            {{ market.categories.map(item => souqDisplayName(item, locale)).join(' · ') }}
          </div>
        </NuxtLink>
      </li>
    </ul>
  </MainContent>
</template>
