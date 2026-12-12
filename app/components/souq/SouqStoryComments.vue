<script setup lang="ts">
import type { mastodon } from 'masto'

/*
 * Comments of a story (SUQ mockup: a 360px side panel). The replies are the
 * status' own (Mastodon context); "Reply" opens the post with the reply box.
 */
const { status } = defineProps<{
  status: mastodon.v1.Status
}>()

const emit = defineEmits<{
  close: []
}>()

const { t } = useI18n()
const { client } = useMasto()

const { data: replies, status: loadState } = useAsyncData(
  () => `souq-story-comments:${status.id}`,
  async () => (await client.value.v1.statuses.$select(status.id).context.fetch()).descendants,
  { server: false, default: () => [] as mastodon.v1.Status[] },
)

function reply() {
  if (!checkLogin())
    return
  navigateToStatus({ status, focusReply: true })
}
</script>

<template>
  <aside
    flex="~ col" bg-base border-base
    class="absolute inset-x-0 bottom-0 z-30 h-70% rounded-t-16px border-t md:static md:h-full md:w-360px md:shrink-0 md:rounded-0 md:border-t-0 md:border-s"
    :aria-label="t('souq.stories.comments')"
    data-testid="souq-story-comments"
  >
    <header flex items-center justify-between px-16px py-12px border-b border-base>
      <h2 text-15px font-bold>
        {{ t('souq.stories.comments') }} <span text-secondary font-normal>({{ status.repliesCount }})</span>
      </h2>
      <button type="button" btn-action-icon :aria-label="t('action.close')" @click="emit('close')">
        <span i-ri:close-line aria-hidden="true" />
      </button>
    </header>
    <div flex-1 overflow-y-auto>
      <TimelineSkeleton v-if="loadState === 'pending'" />
      <p v-else-if="!replies.length" p-6 text-center text-secondary text-14px>
        {{ t('souq.stories.no_comments') }}
      </p>
      <template v-else>
        <StatusCard v-for="item in replies" :key="item.id" :status="item" border="b base" />
      </template>
    </div>
    <footer p-12px border-t border-base>
      <button type="button" btn-solid rounded-full w-full text-14px @click="reply">
        {{ t('souq.stories.reply') }}
      </button>
    </footer>
  </aside>
</template>
