<script setup lang="ts">
/**
 * A card of the Rivage right column: rounded panel, small uppercase heading,
 * optional fold chevron and a "See more / See less" toggle under the rows.
 */
const { title, foldable = false, more = false, moreTo } = defineProps<{
  title: string
  foldable?: boolean
  /** Show the "See more / See less" toggle */
  more?: boolean
  /** With `more`: "See more" opens this page instead of unfolding the rows */
  moreTo?: string
}>()

const open = defineModel<boolean>('open', { default: true })
const expanded = defineModel<boolean>('expanded', { default: false })
</script>

<template>
  <section rounded-8px bg-rail-card px-16px pt-8px pb-4px>
    <div flex items-center justify-between>
      <h2 text-12px leading-16px font-semibold uppercase text-soft>
        {{ title }}
      </h2>
      <button
        v-if="foldable"
        type="button"
        grid h-24px w-24px place-items-center rounded-full text-secondary hover:bg-active
        :aria-expanded="open"
        :aria-label="title"
        @click="open = !open"
      >
        <span i-rivage:chevron text-14px transition-transform duration-150 :class="open ? '' : 'ltr:-rotate-90 rtl:rotate-90'" aria-hidden="true" />
      </button>
    </div>
    <template v-if="open">
      <slot />
      <NuxtLink
        v-if="more && moreTo"
        :to="moreTo"
        mt-4px h-28px inline-flex items-center text-12px font-semibold text-soft hover:underline
      >
        {{ $t('souq.aside.see_more') }}
      </NuxtLink>
      <button
        v-else-if="more"
        type="button"
        mt-4px h-28px text-12px font-semibold text-soft hover:underline
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? $t('souq.aside.see_less') : $t('souq.aside.see_more') }}
      </button>
    </template>
  </section>
</template>
