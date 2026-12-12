<script setup lang="ts">
/**
 * SUQ: the Rivage template's top bar, kept as it is (SiteHeader.vue): the wave
 * mark and the name, the search field centred (545 px), then "Get the app",
 * "Sign in" and "⋯". Only the name changes, to SŨQ.
 */
const route = useRoute()
const nuxtApp = useNuxtApp()
const { t } = useI18n()

// On the home timeline the mark refreshes it and scrolls to the top, as Elk's logo did.
function onClickLogo(event: MouseEvent) {
  if (route.path === '/home') {
    event.preventDefault()
    nuxtApp.hooks.callHook('elk-logo:click')
  }
}

const canInstall = computed(() => !!nuxtApp.$pwa?.showInstallPrompt && !nuxtApp.$pwa?.needRefresh)
</script>

<template>
  <header
    sticky top-0 z-30 flex h-56px items-center gap-8px border="b soft" bg-base px-16px
    data-testid="nav-header"
  >
    <NuxtLink
      to="/home"
      flex shrink-0 items-center gap-8px pe-4px
      :aria-label="t('nav.home')"
      @click="onClickLogo"
    >
      <img src="/suq-wave-logo.svg" alt="" h-32px w-32px rounded-10px>
      <span hidden sm:block text-20px font-bold leading-none tracking-tight text-base>SŨQ</span>
    </NuxtLink>

    <div flex min-w-0 flex-1 justify-center>
      <SearchWidget v-if="isHydrated" header w-full max-w-545px />
    </div>

    <div flex shrink-0 items-center gap-6px>
      <button
        v-if="canInstall"
        type="button"
        class="nav-header-chip"
        @click="nuxtApp.$pwa?.install()"
      >
        {{ t('souq.header.get_app') }}
      </button>
      <SouqSoon v-else>
        <button type="button" class="nav-header-chip">
          {{ t('souq.header.get_app') }}
        </button>
      </SouqSoon>
      <NavUser v-if="isHydrated" header />
      <SouqSoon>
        <button
          type="button"
          :aria-label="t('souq.header.more')"
          grid h-32px w-32px place-items-center rounded-full text-soft hover:bg-active
        >
          <span i-rivage:more text-18px aria-hidden="true" />
        </button>
      </SouqSoon>
    </div>
  </header>
</template>

<style>
.nav-header-chip {
  --at-apply: 'hidden md:flex h-32px items-center rounded-full bg-chip px-12px text-12px font-semibold text-base hover:bg-active';
}
</style>
