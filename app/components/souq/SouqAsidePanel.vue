<script setup lang="ts">
/**
 * A card of the Rivage right column: rounded panel, small uppercase heading,
 * optional fold chevron and a "See more / See less" toggle under the rows.
 */
const { title, foldable = false, more = false } = defineProps<{
  title: string
  foldable?: boolean
  /** Show the "See more / See less" toggle */
  more?: boolean
}>()

const open = defineModel<boolean>('open', { default: true })
const expanded = defineModel<boolean>('expanded', { default: false })
</script>

<template>
  <section rounded-2 bg-rail-card px-16px pt-2 pb-1>
    <div flex items-center justify-between>
      <h2 text-12px leading-4 font-semibold uppercase text-soft>
        {{ title }}
      </h2>
      <button
        v-if="foldable"
        type="button"
        grid h-6 w-6 place-items-center rounded-full text-secondary hover:bg-active
        :aria-expanded="open"
        :aria-label="title"
        @click="open = !open"
      >
        <span i-rivage:chevron text-14px transition-transform duration-150 :class="open ? '' : 'ltr:-rotate-90 rtl:rotate-90'" aria-hidden="true" />
      </button>
    </div>
    <template v-if="open">
      <slot />
      <button
        v-if="more"
        type="button"
        mt-1 h-7 text-12px font-semibold text-soft hover:underline
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? $t('souq.aside.see_less') : $t('souq.aside.see_more') }}
      </button>
    </template>
  </section>
</template>
