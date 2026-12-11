<script setup lang="ts">
import type { mastodon } from 'masto'

const { errors = [] } = defineProps<{
  /** Server errors of the `status.media_ids` field. */
  errors?: string[]
}>()
/*
 * Photos of a listing (T15). Each picked image is uploaded at once through
 * the standard Mastodon media API, like the compose box does; the listing
 * request then only carries the media ids (`status.media_ids`). The server
 * limits apply: number of attachments and image size.
 */
const photos = defineModel<mastodon.v1.MediaAttachment[]>({ required: true })
/** True while an upload runs: the form waits for it before publishing. */
const busy = defineModel<boolean>('busy', { default: false })

const { t } = useI18n()
const { client } = useMasto()
const { formatFileSize } = useFileSizeFormatter()

const input = useTemplateRef<HTMLInputElement>('input')
const uploading = ref(0)
const failures = ref<string[]>([])

const limit = computed(() => currentInstance.value?.configuration?.statuses.maxMediaAttachments || 4)
const maxImageSize = computed(() => currentInstance.value?.configuration?.mediaAttachments.imageSizeLimit || 0)
watch(uploading, value => busy.value = value > 0)
const full = computed(() => photos.value.length + uploading.value >= limit.value)

function pick() {
  input.value?.click()
}

async function upload(file: File) {
  if (!file.type.startsWith('image/')) {
    failures.value.push(`${file.name}: ${t('souq.publish.photos_not_image')}`)
    return
  }
  if (maxImageSize.value > 0 && file.size > maxImageSize.value) {
    failures.value.push(`${file.name}: ${t('state.attachments_limit_image_error', [formatFileSize(maxImageSize.value)])}`)
    return
  }
  uploading.value++
  try {
    const attachment = await client.value.v1.media.create({ file })
    photos.value = [...photos.value, attachment]
  }
  catch (error) {
    failures.value.push(`${file.name}: ${(error as Error).message || t('souq.publish.photos_failed')}`)
  }
  finally {
    uploading.value--
  }
}

async function onFiles(event: Event) {
  const target = event.target as HTMLInputElement
  const files = [...(target.files ?? [])]
  target.value = ''
  failures.value = []

  const room = limit.value - photos.value.length - uploading.value
  if (files.length > room)
    failures.value.push(t('souq.publish.photos_limit', [limit.value]))

  await Promise.all(files.slice(0, Math.max(room, 0)).map(upload))
}

function remove(index: number) {
  photos.value = photos.value.filter((_, position) => position !== index)
}
</script>

<template>
  <fieldset flex="~ col gap2" data-testid="souq-field-photos">
    <legend text-sm font-bold mb1>
      {{ t('souq.publish.photos') }}
      <span text-secondary font-normal>({{ photos.length }}/{{ limit }})</span>
    </legend>

    <div flex="~ gap2 wrap">
      <div v-for="(photo, index) in photos" :key="photo.id" relative w-24 h-24 rounded overflow-hidden border="~ base" data-testid="souq-photo">
        <img :src="photo.previewUrl || photo.url || ''" :alt="photo.description || ''" w-full h-full object-cover>
        <button
          type="button"
          absolute top-1 inset-ie-1 rounded-full bg-black:60 text-white p1 flex
          :aria-label="t('souq.publish.photos_remove')"
          :title="t('souq.publish.photos_remove')"
          data-testid="souq-photo-remove"
          @click="remove(index)"
        >
          <span i-ri:close-line text-sm aria-hidden="true" />
        </button>
      </div>
      <div v-for="n in uploading" :key="`uploading-${n}`" w-24 h-24 rounded border="~ base dashed" flex items-center justify-center text-secondary>
        <span i-ri:loader-2-fill animate-spin aria-hidden="true" />
        <span sr-only>{{ t('souq.publish.photos_uploading') }}</span>
      </div>
      <button
        v-if="!full"
        type="button"
        w-24 h-24 rounded border="~ base dashed" flex="~ col gap1" items-center justify-center text-secondary hover:text-primary hover:border-primary text-xs
        data-testid="souq-photo-add"
        @click="pick"
      >
        <span i-ri:image-add-line text-xl aria-hidden="true" />
        {{ t('souq.publish.photos_add') }}
      </button>
    </div>
    <input ref="input" type="file" accept="image/*" multiple hidden data-testid="souq-photo-input" @change="onFiles">

    <span text-xs text-secondary>{{ t('souq.publish.photos_hint') }}</span>
    <span v-for="item in [...failures, ...errors]" :key="item" text-sm text-red-600 dark:text-red-400 data-testid="souq-error-status.media_ids">
      {{ item }}
    </span>
  </fieldset>
</template>
