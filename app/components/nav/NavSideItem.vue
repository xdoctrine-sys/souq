<script setup lang="ts">
// SUQ: the row template makes this a multi-root component, so attributes (e.g. xl:hidden) are passed on by hand
defineOptions({ inheritAttrs: false })

const { text, icon, to, userOnly = false, command } = defineProps<{
  text?: string
  icon: string
  /** SUQ: without a target the entry is a Rivage entry SUQ does not offer yet (LIVE): a click says "Coming soon". */
  to?: string | Record<string, string>
  userOnly?: boolean
  command?: boolean
}>()

defineSlots<{
  icon: (props: object) => void
  default: (props: object) => void
}>()

const router = useRouter()

const [DefineRow, ReuseRow] = createReusableTemplate()

useCommand({
  scope: 'Navigation',

  name: () => text ?? (typeof to === 'string' ? to as string : to?.name ?? ''),
  icon: () => icon,
  visible: () => command && !!to,

  onActivate() {
    if (to)
      router.push(to)
  },
})

// SUQ: `nav-side-active` lets the wide Rivage menu draw the current entry on grey instead of orange
const activeClass = ref('text-primary nav-side-active')
onHydrated(async () => {
  // TODO: force NuxtLink to reevaluate, we now we are in this route though, so we should force it to active
  // we don't have currentServer defined until later
  activeClass.value = ''
  await nextTick()
  activeClass.value = 'text-primary nav-side-active'
})

// Optimize rendering for the common case of being logged in, only show visual feedback for disabled user-only items
// when we know there is no user.
const noUserDisable = computed(() => !isHydrated.value || (userOnly && !currentUser.value))
const noUserVisual = computed(() => isHydrated.value && userOnly && !currentUser.value)
</script>

<template>
  <!-- SUQ: one row markup, used by the link and by the "Coming soon" entry -->
  <DefineRow>
    <CommonTooltip :disabled="!isMediumOrLargeScreen" :content="text" placement="right">
      <div
        class="item"
        flex items-center gap4
        xl="ml0 mr5 px5 w-auto nav-side-row"
        :class="isSmallScreen
          ? `
            w-full
            px5 sm:mxa
            transition-colors duration-200 transform
            hover-bg-gray-100 hover-dark:(bg-gray-700 text-white)
          ` : `
            w-fit rounded-3
            px2 mx3 sm:mxa
            transition-100
            elk-group-hover-bg-active
            group-focus-visible:ring-2
            group-focus-visible:ring-current
          `"
      >
        <slot name="icon">
          <div :class="icon" text-xl />
        </slot>
        <slot>
          <span block sm:hidden xl:block select-none>{{ isHydrated ? text : '&nbsp;' }}</span>
        </slot>
      </div>
    </CommonTooltip>
  </DefineRow>
  <NuxtLink
    v-if="to"
    v-bind="$attrs"
    :to="to"
    :disabled="noUserDisable"
    :class="noUserVisual ? 'op25 pointer-events-none ' : ''"
    :active-class="activeClass"
    group focus:outline-none disabled:pointer-events-none
    :tabindex="noUserDisable ? -1 : undefined"
    @click="$scrollToTop"
  >
    <ReuseRow />
  </NuxtLink>
  <SouqSoon v-else v-bind="$attrs">
    <button type="button" group focus:outline-none w-full text-start>
      <ReuseRow />
    </button>
  </SouqSoon>
</template>

<style scoped>
  .item {
    padding-top: 0.5rem;
    padding-bottom: 0.5rem;
  }
  @media screen and ( max-height: 820px ) and ( min-width: 1280px ) {
    .item {
      padding-top: 0.25rem;
      padding-bottom: 0.25rem;
    }
  }
  @media screen and ( max-height: 780px ) and ( min-width: 640px ) {
    .item {
      padding-top: 0.35rem;
      padding-bottom: 0.35rem;
    }
  }
  @media screen and ( max-height: 780px ) and ( min-width: 1280px ) {
    .item {
      padding-top: 0.05rem;
      padding-bottom: 0.05rem;
    }
  }
  /* SUQ: wide screens use the Rivage menu rows (in px: Elk's root is 15px, the template's 16px): 40px tall, 20px icon, 14px grey text,
     the current entry semi-bold on grey (not orange) */
  @media screen and ( min-width: 1280px ) {
    .item {
      height: 40px;
      width: 100%;
      margin: 0;
      padding: 0 8px;
      gap: 8px;
      border-radius: 8px;
      font-size: 14px;
      line-height: 20px;
      color: var(--c-text-soft);
    }
    .item :deep(> div:first-child) {
      /* Elk icons are drawn at 1.2em: 20px icons as in the template */
      font-size: calc(20px / 1.2);
    }
    .nav-side-active .item {
      background: var(--c-bg-active);
      color: var(--c-text-base);
      font-weight: 600;
    }
  }
</style>
