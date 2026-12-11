<script setup lang="ts">
/** "Publish a listing" link of the market and category pages, for signed-in users. */
const { category } = defineProps<{
  /** Category to preselect in the form. */
  category?: string
}>()

const { t } = useI18n()
const to = computed(() => category ? { path: '/listings/new', query: { category } } : '/listings/new')
</script>

<template>
  <NuxtLink
    v-if="isHydrated && currentUser"
    :to="to"
    btn-solid rounded-full flex="~ gap1" items-center py1 px3 text-sm whitespace-nowrap
    data-testid="souq-publish-link"
  >
    <span i-ri:add-line aria-hidden="true" />
    {{ t('souq.publish.action') }}
  </NuxtLink>
</template>
