<script setup lang="ts">
import { usePreferences } from '~/composables/settings'

const route = useRoute()
const info = useBuildInfo()

const wideLayout = computed(() => route.meta.wideLayout ?? false)

const showUserPicker = logicAnd(
  usePreferences('experimentalUserPicker'),
  () => useUsers().value.length > 1,
)

const isGrayscale = usePreferences('grayscaleMode')
const instance = computed(() => instanceStorage.value[currentServer.value])
</script>

<template>
  <!-- SUQ: on wide screens the left sidebar is pinned to the window edge, full height (SUQ mockup, ben 2026-12-11) -->
  <!-- SUQ: the Rivage top bar (3.5rem) sits above the three columns, so they stick below it -->
  <NavHeader />
  <div h-full xl:ps-72 :data-mode="isHydrated && isGrayscale ? 'grayscale' : ''">
    <main flex w-full mxa lg:max-w-80rem xl:justify-center>
      <aside class="w-1/8 md:w-1/6 lg:w-1/5 xl:w-72 zen-hide" hidden sm:flex justify-end relative xl:fixed xl:top-14 xl:inset-is-0 xl:z-10 xl:h="[calc(100dvh-3.5rem)]" bg-base>
        <div sticky top-14 w-20 xl:w-full h="[calc(100dvh-3.5rem)]" flex="~ col" lt-xl-items-center>
          <slot name="left">
            <div flex="~ col" overflow-y-auto scrollbar-hide justify-between h-full max-w-full overflow-x-hidden>
              <NavTitle />
              <NavSide command />
              <div flex-auto />
              <div v-if="isHydrated" flex flex-col sticky bottom-0 bg-base :class="currentUser ? 'xl:border-t xl:border-base' : ''">
                <div hidden xl:block>
                  <UserSignInEntry v-if="!currentUser" />
                </div>
                <div v-if="currentUser" p6 pb8 w-full>
                  <div hidden xl-block>
                    <UserPicker v-if="showUserPicker" />
                    <div v-else flex="~" items-center justify-between>
                      <NuxtLink
                        hidden xl:block
                        rounded-3 text-primary text-start w-full
                        hover:bg-active cursor-pointer transition-100
                        :to="getAccountRoute(currentUser.account)"
                      >
                        <AccountInfo :account="currentUser.account" md:break-words square />
                      </NuxtLink>
                      <UserDropdown />
                    </div>
                  </div>
                  <UserDropdown xl:hidden />
                </div>
                <NavSideFooter hidden xl:flex />
              </div>
            </div>
          </slot>
        </div>
      </aside>
      <div w-full min-h-screen :class="isHydrated && wideLayout ? 'xl:w-full sm:w-600px' : 'sm:w-600px md:shrink-0'" border-base>
        <div min-h="[calc(100vh-3.5rem)]" sm:min-h-screen>
          <slot />
        </div>
        <div sticky left-0 right-0 bottom-0 z-10 bg-base pb="[env(safe-area-inset-bottom)]" transition="padding 20">
          <CommonOfflineChecker v-if="isHydrated" />
          <NavBottom v-if="isHydrated" sm:hidden />
        </div>
      </div>
      <aside v-if="isHydrated && !wideLayout" class="hidden lg:w-1/5 xl:w-1/4 sm:none xl:block zen-hide">
        <div sticky top-14 h="[calc(100dvh-3.5rem)]" flex="~ col" gap-2 py3 ms-2>
          <slot name="right">
            <!-- SUQ: the search field lives in the top bar now -->

            <!-- server info -->
            <div v-if="!currentUser && instance" grid gap-3 m3>
              <span text-size-lg text-primary font-bold>{{ instance.title }}</span>
              <img v-if="instance.thumbnail?.url" rounded-3 :src="instance.thumbnail.url" :alt="$t('server.thumbnail_description', [instance.title])">
              <p text-secondary>
                {{ instance.description }}
              </p>
            </div>

            <div flex-auto />
            <PwaPrompt />
            <PwaInstallPrompt />
            <LazyCommonPreviewPrompt v-if="info.env === 'preview'" />
            <NavFooter />
          </slot>
        </div>
      </aside>
    </main>
    <ModalContainer />
  </div>
</template>
