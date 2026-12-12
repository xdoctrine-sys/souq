<script setup lang="ts">
import type { mastodon } from 'masto'

const { status, item = false } = defineProps<{
  status: mastodon.v1.Status
  /** SUQ feed: shown as an entry of the post's ⋯ menu instead of a link under the text */
  item?: boolean
}>()

const {
  toggle: _toggleTranslation,
  translation,
  enabled: isTranslationEnabled,
} = await useTranslation(status, getLanguageCode())
const preferenceHideTranslation = usePreferences('hideTranslation')

const showButton = computed(() =>
  !preferenceHideTranslation.value
  && isTranslationEnabled
  && status.content.trim().length,
)

const translating = ref(false)
async function toggleTranslation() {
  translating.value = true
  try {
    await _toggleTranslation()
  }
  finally {
    translating.value = false
  }
}
</script>

<template>
  <CommonDropdownItem
    is="button"
    v-if="showButton && item"
    :text="translation.visible ? $t('menu.show_untranslated') : $t('menu.translate_post')"
    :icon="translating ? 'i-ri:loader-2-fill animate-spin' : 'i-ri:translate'"
    :disabled="translating"
    @click="toggleTranslation"
  />
  <div v-else-if="showButton">
    <button
      p-0 flex="~ center" gap-2 text-sm
      :disabled="translating" disabled-bg-transparent btn-text class="disabled-text-$c-text-btn-disabled-deeper" @click="toggleTranslation"
    >
      <span v-if="translating" block animate-spin preserve-3d>
        <span block i-ri:loader-2-fill />
      </span>
      <div v-else i-ri:translate />
      {{ translation.visible ? $t('menu.show_untranslated') : $t('menu.translate_post') }}
    </button>
  </div>
</template>

<style scoped></style>
