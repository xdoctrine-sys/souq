<script setup lang="ts">
import type { SouqCategoryNode } from '~/types/souq'
import { souqDisplayName } from '~/composables/souq/listing'
import { souqBrowsePath } from '~/composables/souq/taxonomy'

/** Links to categories (a market's categories, or a category's children). */
const { categories, title } = defineProps<{
  categories: SouqCategoryNode[]
  title?: string
}>()

const { locale } = useI18n()
</script>

<template>
  <nav v-if="categories.length" px4 py3 border="b base" :aria-label="title" data-testid="souq-category-chips">
    <h2 v-if="title" text-sm text-secondary mb2>
      {{ title }}
    </h2>
    <ul flex="~ gap2 wrap">
      <li v-for="item in categories" :key="item.code">
        <NuxtLink
          :to="souqBrowsePath(`/categories/${encodeURIComponent(item.code)}`)"
          block px3 py1 rounded-full border="~ base" text-sm hover:bg-active
        >
          {{ souqDisplayName(item, locale) }}
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
