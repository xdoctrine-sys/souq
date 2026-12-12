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
  <!-- SUQ: the Rivage top bar (3.5rem) sits above the three columns, so they stick below it -->
  <!-- SUQ: the columns sit side by side as in the Rivage template: menu 288px (icon rail below xl),
       timeline filling the room up to 756px, right column 316px, 16px apart, centred in 1392px (ben, 2026-12-12) -->
  <NavHeader />
  <div h-full :data-mode="isHydrated && isGrayscale ? 'grayscale' : ''">
    <main flex w-full mxa md:max-w-1392px md:justify-center md:gap-16px md:px-16px>
      <aside class="w-1/8 md:w-20 xl:w-72 zen-hide" hidden sm:flex justify-end relative md:shrink-0 xl:basis-288px>
        <div sticky top-14 w-20 xl:w-full h="[calc(100dvh-3.5rem)]" flex="~ col" lt-xl-items-center>
          <slot name="left">
            <div flex="~ col" overflow-y-auto scrollbar-hide justify-between h-full max-w-full overflow-x-hidden>
              <NavTitle />
              <!-- SUQ: a visitor who is not signed in sees the sign-up card instead of the menu (ben, 2026-12-12) -->
              <NavSide command :class="isHydrated && !currentUser ? 'xl:hidden' : ''" />
              <div flex-auto :class="isHydrated && !currentUser ? 'xl:hidden' : ''" />
              <div v-if="isHydrated" flex flex-col sticky bottom-0 bg-base :class="currentUser ? 'xl:border-t xl:border-base' : 'xl:static xl:order-first xl:pt-3'">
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
      <div w-full min-h-screen :class="isHydrated && wideLayout ? 'xl:w-full sm:w-600px' : 'sm:w-600px md:w-auto md:flex-1 md:min-w-0 md:max-w-756px'" border-base>
        <div min-h="[calc(100vh-3.5rem)]" sm:min-h-screen>
          <slot />
        </div>
        <div sticky left-0 right-0 bottom-0 z-10 bg-base pb="[env(safe-area-inset-bottom)]" transition="padding 20">
          <CommonOfflineChecker v-if="isHydrated" />
          <NavBottom v-if="isHydrated" sm:hidden />
        </div>
      </div>
      <aside v-if="isHydrated && !wideLayout" class="hidden lg:w-1/5 xl:w-316px xl:shrink-0 sm:none xl:block zen-hide">
        <div sticky top-14 h="[calc(100dvh-3.5rem)]" flex="~ col" gap-2 py3 ms-2 xl:ms-0>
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
