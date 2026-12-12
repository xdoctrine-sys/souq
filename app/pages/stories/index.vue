<script setup lang="ts">
// SUQ: Stories screen (SUQ mockup, ben 2026-12-12). Wide layout: the screen
// needs room for the author, the video and the actions side by side.
definePageMeta({
  wideLayout: true,
})

const { t } = useI18n()

useHydratedHead({
  title: () => t('souq.stories.title'),
})
</script>

<template>
  <!-- The viewer sits outside MainContent's 600px column: it needs the whole wide area. -->
  <div>
    <MainContent>
      <template #title>
        <MainTitle as="router-link" to="/stories" icon="i-ri:slideshow-3-line">
          {{ t('souq.stories.title') }}
        </MainTitle>
      </template>
      <template #actions>
        <NuxtLink
          v-if="isHydrated && currentUser"
          to="/stories/new"
          btn-solid rounded-full flex="~ gap1" items-center py1 px3 text-sm whitespace-nowrap
          data-testid="souq-story-create-link"
        >
          <span i-ri:add-line aria-hidden="true" />
          {{ t('souq.stories.create') }}
        </NuxtLink>
      </template>
    </MainContent>
    <SouqStoryViewer />
  </div>
</template>
