<script setup lang="ts">
// SUQ: discreet footer of the left sidebar, below the sign-in block (as in the SUQ mockup).
const buildInfo = useBuildInfo()
const config = useRuntimeConfig()
const year = new Date(buildInfo.time).getFullYear()

const colorMode = useColorMode()
function toggleDark() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <footer px8 pb4 text-xs text-secondary-light flex-col gap1>
    <div flex="~ col gap1" font-semibold text-secondary>
      <NuxtLink to="/settings/about" hover:text-base transition-colors>
        {{ $t('settings.about.label') }}
      </NuxtLink>
      <NuxtLink v-if="config.public.privacyPolicyUrl" :to="config.public.privacyPolicyUrl" hover:text-base transition-colors>
        {{ $t('nav.privacy') }}
      </NuxtLink>
    </div>
    <div flex items-center justify-between mt-1>
      <span>© {{ year }} {{ $t('app_name') }}</span>
      <CommonTooltip :content="$t('nav.toggle_theme')">
        <button flex dark-i-ri:sun-line i-ri:moon-line text-base hover:text-base transition-colors :aria-label="$t('nav.toggle_theme')" @click="toggleDark()" />
      </CommonTooltip>
    </div>
  </footer>
</template>
