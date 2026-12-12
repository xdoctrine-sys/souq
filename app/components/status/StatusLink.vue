<script setup lang="ts">
import type { mastodon } from 'masto'

const { status, disableLink } = defineProps<{
  status: mastodon.v1.Status
  hover?: boolean
  disableLink?: boolean
}>()

const el = ref<HTMLElement>()
// SUQ: the Rivage post column draws its own card padding (16px by 4px), with no gap
// under the empty reblog/pinned rows
const feed = useStatusFeedLayout()
const router = useRouter()
const statusRoute = computed(() => getStatusRoute(status))

function onclick(evt: MouseEvent | KeyboardEvent) {
  if (disableLink)
    return

  const path = evt.composedPath() as HTMLElement[]
  const el = path.find(el => ['A', 'BUTTON', 'IMG', 'VIDEO'].includes(el.tagName?.toUpperCase()))
  const text = window.getSelection()?.toString()
  const isCustomEmoji = el?.parentElement?.classList.contains('custom-emoji')
  if ((!el && !text) || isCustomEmoji)
    go(evt)
}

function go(evt: MouseEvent | KeyboardEvent) {
  if (evt.metaKey || evt.ctrlKey) {
    window.open(statusRoute.value.href)
  }
  else {
    cacheStatus(status)
    router.push(statusRoute.value)
  }
}
</script>

<template>
  <div
    :id="`status-${status.id}`"
    ref="el"
    relative flex="~ col"
    :class="[feed ? 'px-16px py-4px' : 'gap1 pb-2 ps-3 pe-4', { 'hover:bg-active': hover }]"
    tabindex="0"
    focus:outline-none focus-visible:ring="2 primary inset"
    aria-roledescription="status-card"
    :lang="status.language ?? undefined"
    @click="onclick"
    @keydown.enter="onclick"
  >
    <slot />
  </div>
</template>
