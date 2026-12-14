<script setup lang="ts">
/**
 * SUQ: the Rivage template's feed tabs, beside the sort control ("For you",
 * "Following", "Local"), with the small 20px rule under the current one.
 * "For you" is every post the server sees (federated timeline), "Following" the
 * home timeline (signed in only), "Local" the server's own posts.
 */
const route = useRoute()
const { t } = useI18n()

const tabs = computed(() => {
  const server = isHydrated.value ? `/${currentServer.value}` : ''
  return [
    { key: 'for_you', to: `${server}/public` },
    ...(currentUser.value ? [{ key: 'following', to: '/home' }] : []),
    { key: 'local', to: `${server}/public/local` },
  ]
})

const activeKey = computed(() => {
  if (route.path === '/home')
    return 'following'
  return route.path.endsWith('/public/local') ? 'local' : 'for_you'
})

// The rule slides under the current tab: transform only, hidden until placed.
// offsetLeft is measured from the left edge, so the rule is anchored there in RTL too.
const row = ref<HTMLElement>()
const shift = ref(0)
const placed = ref(false)

function place() {
  const el = row.value?.querySelector<HTMLElement>('[aria-selected="true"]')
  if (!el)
    return
  shift.value = el.offsetLeft + el.offsetWidth / 2 - 10
  placed.value = true
}

onMounted(place)
watch([activeKey, tabs], () => nextTick(place))
useResizeObserver(row, place)
</script>

<template>
  <nav shrink-0 data-testid="timeline-feed-tabs">
    <div ref="row" relative flex h-36px items-center gap-4px role="tablist" :aria-label="t('souq.feed.tabs.label')">
      <NuxtLink
        v-for="tab in tabs"
        :key="tab.key"
        :to="tab.to"
        role="tab"
        :aria-selected="tab.key === activeKey"
        flex h-36px items-center justify-center ws-nowrap rounded-full px-12px text-14px transition-colors
        :class="tab.key === activeKey ? 'font-bold text-base' : 'font-medium text-soft hover:text-base'"
      >
        {{ t(`souq.feed.tabs.${tab.key}`) }}
      </NuxtLink>
      <span
        aria-hidden="true"
        pointer-events-none absolute bottom-0 h-2px w-20px rounded-full bg-current text-base
        transition-transform duration-200 ease-out motion-reduce:transition-none
        :class="placed ? '' : 'op-0'"
        :style="{ left: 0, transform: `translateX(${shift}px)` }"
      />
    </div>
  </nav>
</template>
