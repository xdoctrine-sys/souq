<script setup lang="ts">
import type { mastodon } from 'masto'
import { createSouqStory } from '~/composables/souq/api'
import { readVideoFile, SOUQ_STORY_MAX_SECONDS, storyVideoProblem } from '~/composables/souq/stories'

/*
 * "Create a story" (ben, 2026-12-12): one vertical video of at most a minute
 * and a short text. The video is uploaded through `/api/v2/media`, which
 * answers before the server has converted it; masto waits for the end of the
 * conversion, so a long video cannot time out the upload request.
 */
const emit = defineEmits<{
  published: [status: mastodon.v1.Status]
}>()

const { t } = useI18n()
const { client } = useMasto()

const input = useTemplateRef<HTMLInputElement>('input')
const text = ref('')
const media = ref<mastodon.v1.MediaAttachment | null>(null)
const preview = ref<string | null>(null)
const uploading = ref(false)
const publishing = ref(false)
const error = ref('')

const maxVideoSize = computed(() => currentInstance.value?.configuration?.mediaAttachments.videoSizeLimit || 0)
const maxCharacters = computed(() => currentInstance.value?.configuration?.statuses.maxCharacters || 500)
const canPublish = computed(() => !!media.value && !uploading.value && !publishing.value && text.value.length <= maxCharacters.value)

function pick() {
  input.value?.click()
}

function reset() {
  if (preview.value)
    URL.revokeObjectURL(preview.value)
  preview.value = null
  media.value = null
}

async function onFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file)
    return
  error.value = ''
  reset()

  const problem = storyVideoProblem(await readVideoFile(file))
  if (problem) {
    error.value = t(`souq.stories.error_${problem}`, [SOUQ_STORY_MAX_SECONDS])
    return
  }
  if (maxVideoSize.value > 0 && file.size > maxVideoSize.value) {
    error.value = t('souq.stories.error_too_big')
    return
  }

  preview.value = URL.createObjectURL(file)
  uploading.value = true
  try {
    media.value = await client.value.v2.media.create({ file })
  }
  catch (cause) {
    reset()
    error.value = (cause as Error).message || t('souq.stories.error_upload')
  }
  finally {
    uploading.value = false
  }
}

async function publish() {
  if (!media.value || !canPublish.value)
    return
  publishing.value = true
  error.value = ''
  try {
    const status = await createSouqStory(client.value, { status: text.value, media_ids: [media.value.id] })
    reset()
    text.value = ''
    emit('published', status)
  }
  catch (cause) {
    const details = (cause as { details?: Record<string, string[]> }).details
    error.value = details ? Object.values(details).flat().join(' ') : (cause as Error).message || t('souq.stories.error_publish')
  }
  finally {
    publishing.value = false
  }
}

onBeforeUnmount(reset)
</script>

<template>
  <form flex="~ col gap4" p4 data-testid="souq-story-form" @submit.prevent="publish">
    <p text-secondary text-sm>
      {{ t('souq.stories.form_hint', [SOUQ_STORY_MAX_SECONDS]) }}
    </p>

    <div flex justify-center>
      <button
        v-if="!preview"
        type="button"
        w-60 rounded-xl border-2 border-dashed border-base flex="~ col gap2" items-center justify-center text-secondary hover:text-primary
        style="aspect-ratio: 9 / 16"
        data-testid="souq-story-pick"
        @click="pick"
      >
        <span i-ri:video-add-line text-4xl aria-hidden="true" />
        {{ t('souq.stories.pick_video') }}
      </button>
      <div v-else relative w-60 rounded-xl overflow-hidden bg-black style="aspect-ratio: 9 / 16">
        <video :src="preview" muted playsinline autoplay loop w-full h-full object-contain />
        <div v-if="uploading" absolute inset-0 flex="~ col gap2" items-center justify-center bg-black:60 text-white text-sm>
          <span i-ri:loader-4-line animate-spin text-2xl aria-hidden="true" />
          {{ t('souq.stories.uploading') }}
        </div>
        <button
          v-else type="button"
          absolute top-2 inset-ie-2 w-8 h-8 rounded-full bg-black:60 text-white flex items-center justify-center
          :aria-label="t('souq.stories.change_video')"
          @click="pick"
        >
          <span i-ri:refresh-line aria-hidden="true" />
        </button>
      </div>
      <input ref="input" type="file" accept="video/*" hidden data-testid="souq-story-file" @change="onFile">
    </div>

    <label flex="~ col gap1">
      <span font-bold text-sm>{{ t('souq.stories.text') }}</span>
      <textarea v-model="text" rows="3" dir="auto" input-base p2 rounded-lg :placeholder="t('souq.stories.text_placeholder')" />
      <span text-xs text-secondary self-end tabular-nums>{{ text.length }}/{{ maxCharacters }}</span>
    </label>

    <p v-if="error" role="alert" text-red-500 text-sm data-testid="souq-story-error">
      {{ error }}
    </p>

    <button type="submit" btn-solid rounded-full py2 :disabled="!canPublish" data-testid="souq-story-publish">
      {{ publishing ? t('souq.stories.publishing') : t('souq.stories.publish') }}
    </button>
  </form>
</template>
