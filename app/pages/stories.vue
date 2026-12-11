<script setup lang="ts">
// SUQ: Stories screen from the SUQ mockup. The body stays empty for now (ben, 2026-12-11).
const { t } = useI18n()

useHydratedHead({
  title: () => t('souq.stories.title'),
})
</script>

<template>
  <MainContent>
    <template #title>
      <MainTitle as="router-link" to="/stories" icon="i-ri:slideshow-3-line">
        {{ t('souq.stories.title') }}
      </MainTitle>
    </template>
  </MainContent>
</template>
