<script setup lang="ts">
import { STORAGE_KEY_LAST_ACCESSED_EXPLORE_ROUTE, STORAGE_KEY_LAST_ACCESSED_NOTIFICATION_ROUTE, STORAGE_KEY_NAV_MORE_OPEN } from '~/constants'

defineProps<{
  command?: boolean
}>()
const { notifications } = useNotifications()
const useStarFavoriteIcon = usePreferences('useStarFavoriteIcon')
const lastAccessedNotificationRoute = useLocalStorage(STORAGE_KEY_LAST_ACCESSED_NOTIFICATION_ROUTE, '')
const lastAccessedExploreRoute = useLocalStorage(STORAGE_KEY_LAST_ACCESSED_EXPLORE_ROUTE, '')

const notificationsLink = computed(() => {
  const hydrated = isHydrated.value
  const user = currentUser.value
  const lastRoute = lastAccessedNotificationRoute.value
  if (!hydrated || !user || !lastRoute) {
    return '/notifications'
  }

  return `/notifications/${lastRoute}`
})
const exploreLink = computed(() => {
  const hydrated = isHydrated.value
  const server = currentServer.value
  let lastRoute = lastAccessedExploreRoute.value
  if (!hydrated) {
    return '/explore'
  }

  if (lastRoute.length) {
    lastRoute = `/${lastRoute}`
  }

  return server ? `/${server}/explore${lastRoute}` : `/explore${lastRoute}`
})
const profileLink = computed(() => {
  const user = currentUser.value
  if (!isHydrated.value || !user)
    return '/home'
  return getAccountRoute(user.account).fullPath
})
const followingLink = computed(() => {
  const user = currentUser.value
  if (!isHydrated.value || !user)
    return '/home'
  return `${getAccountRoute(user.account).fullPath}/following`
})

// SUQ: the Rivage "More" fold, closed at first; remembered so signed-in people keep it open
const moreOpen = useLocalStorage(STORAGE_KEY_NAV_MORE_OPEN, false)
const showMore = computed(() => isHydrated.value && moreOpen.value)
</script>

<template>
  <!-- SUQ: the Rivage menu. On wide screens: a "Navigation" title, four entries, then a "More" fold
       (closed at first) with the template's five entries and every other SUQ entry after them.
       Narrower layouts (icon rail, mobile drawer) show every entry, as before. -->
  <nav sm:px3 xl:px-4px flex="~ col" lt-xl:gap-2 shrink text-size-base leading-normal md:text-lg h-full lt-xl:mt-4px overflow-y-auto scrollbar-hide>
    <NavSideItem :text="$t('nav.search')" to="/search" icon="i-ri:search-line" xl:hidden :command="command" />
    <div class="spacer" sm:mx3 shrink xl:hidden role="separator" aria-hidden="true" />

    <p hidden xl:block mt-8px px-8px pt-4px pb-4px text-14px leading-20px font-semibold text-base>
      {{ $t('souq.nav.title') }}
    </p>
    <NavSideItem :text="$t('nav.home')" to="/home" icon="i-ri:home-5-line" user-only :command="command" />
    <NavSideItem :text="$t('nav.explore')" :to="exploreLink" icon="i-ri:compass-3-line" :command="command" />
    <NavSideItem :text="$t('souq.browse.markets')" :to="isHydrated ? `/${currentServer}/markets` : '/markets'" icon="i-ri:store-2-line" :command="command" />
    <NavSideItem :text="$t('souq.nav.live')" icon="i-ri:live-line" />

    <button
      type="button"
      hidden xl:flex items-center gap-8px h-40px w-full mt-4px px-8px rounded-8px
      text-14px leading-20px font-semibold text-base text-start hover:bg-active
      :aria-expanded="showMore"
      aria-controls="nav-side-more"
      @click="moreOpen = !moreOpen"
    >
      <span i-ri:more-line text-16.667px aria-hidden="true" />
      <span flex-1>{{ $t('souq.nav.more') }}</span>
      <span
        i-rivage:chevron text-16px text-secondary transition-transform duration-150 aria-hidden="true"
        :class="showMore ? '' : 'ltr:-rotate-90 rtl:rotate-90'"
      />
    </button>

    <div id="nav-side-more" :class="showMore ? 'contents' : 'contents xl:hidden'">
      <NavSideItem :text="$t('souq.stories.title')" to="/stories" icon="i-ri:slideshow-3-line" :command="command" />
      <NavSideItem :text="$t('account.following')" :to="followingLink" icon="i-ri:user-follow-line" user-only :command="command" />
      <NavSideItem :text="$t('nav.local')" :to="isHydrated ? `/${currentServer}/public/local` : '/public/local'" icon="i-ri:group-2-line" :command="command" />
      <NavSideItem :text="$t('nav.federated')" :to="isHydrated ? `/${currentServer}/public` : '/public'" icon="i-ri:earth-line" :command="command" />
      <NavSideItem :text="$t('nav.profile')" :to="profileLink" icon="i-ri:user-line" user-only :command="command" />

      <div class="spacer" sm:mx3 shrink hidden sm:block xl:hidden role="separator" aria-hidden="true" />
      <NavSideItem :text="$t('nav.notifications')" :to="notificationsLink" icon="i-ri:notification-4-line" user-only :command="command">
        <template #icon>
          <div flex relative>
            <div class="i-ri:notification-4-line" text-xl />
            <div v-if="notifications" class="top-[-0.3rem] right-[-0.3rem]" absolute font-bold rounded-full h-4 w-4 text-xs bg-primary text-on-primary flex items-center justify-center>
              {{ notifications < 10 ? notifications : '•' }}
            </div>
          </div>
        </template>
      </NavSideItem>
      <NavSideItem :text="$t('nav.conversations')" to="/conversations" icon="i-ri:at-line" user-only :command="command" />
      <NavSideItem :text="$t('nav.favourites')" to="/favourites" :icon="useStarFavoriteIcon ? 'i-ri:star-line' : 'i-ri:heart-3-line'" user-only :command="command" />
      <NavSideItem :text="$t('nav.bookmarks')" to="/bookmarks" icon="i-ri:bookmark-line" user-only :command="command" />

      <div class="spacer" sm:mx3 shrink hidden sm:block xl:hidden role="separator" aria-hidden="true" />
      <NavSideItem :text="$t('action.compose')" to="/compose" icon="i-ri:quill-pen-line" user-only :command="command" />
      <NavSideItem :text="$t('souq.publish.action')" to="/listings/new" icon="i-ri:price-tag-3-line" user-only :command="command" />
      <NavSideItem :text="$t('souq.mine.title')" to="/listings/mine" icon="i-ri:price-tag-2-line" user-only :command="command" />
      <NavSideItem :text="$t('nav.scheduled_posts')" to="/scheduled-posts" icon="i-ri:calendar-schedule-line" user-only :command="command" />

      <div class="spacer" sm:mx3 shrink hidden sm:block xl:hidden role="separator" aria-hidden="true" />
      <NavSideItem :text="$t('nav.lists')" :to="isHydrated ? `/${currentServer}/lists` : '/lists'" icon="i-ri:list-check" user-only :command="command" />
      <NavSideItem :text="$t('nav.hashtags')" to="/hashtags" icon="i-ri:hashtag" user-only :command="command" />
      <NavSideItem :text="$t('nav.collections')" :to="isHydrated ? `/${currentServer}/collections` : '/collections'" icon="i-ri:shapes-line" user-only :command="command" />
      <NavSideItem :text="$t('nav.settings')" to="/settings" icon="i-ri:settings-3-line" :command="command" />
    </div>
  </nav>
</template>

<style scoped>
  /* SUQ: thin divider between menu groups, as in the SUQ mockup */
  .spacer {
    margin-top: 0.25em;
    margin-bottom: 0.25em;
    border-top: 1px solid var(--c-border);
  }
  @media screen and ( max-height: 920px ) and ( min-width: 640px ) {
    .spacer {
      margin-top: 0;
      margin-bottom: 0;
    }
  }
</style>
