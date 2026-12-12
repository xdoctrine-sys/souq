<script setup lang="ts">
import type { mastodon } from 'masto'

// SUQ: "Create a story" (ben, 2026-12-12). Signed-in users only.
definePageMeta({
  name: 'souq-story-new',
  middleware: 'auth',
})

const { t } = useI18n()

useHydratedHead({
  title: () => t('souq.stories.create'),
})

async function published(status: mastodon.v1.Status) {
  cacheStatus(status, undefined, true)
  await navigateTo('/stories')
}
</script>

<template>
  <MainContent back>
    <template #title>
      <MainTitle icon="i-ri:slideshow-3-line">
        {{ t('souq.stories.create') }}
      </MainTitle>
    </template>
    <SouqStoryForm @published="published" />
  </MainContent>
</template>
