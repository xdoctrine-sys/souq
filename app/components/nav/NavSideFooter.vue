<script setup lang="ts">
// SUQ: discreet footer of the left sidebar, below the sign-in block (as in the SUQ mockup).
// The mockup's Company / Program / Terms links stay hidden until those pages exist (ben, 2026-12-11).
const buildInfo = useBuildInfo()
const year = new Date(buildInfo.time).getFullYear()

const colorMode = useColorMode()
function toggleDark() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <footer px8 pb4 text-xs text-secondary-light flex-col>
    <div flex items-center justify-between>
      <span>© {{ year }} {{ $t('app_name') }}</span>
      <CommonTooltip :content="$t('nav.toggle_theme')">
        <button flex dark-i-ri:sun-line i-ri:moon-line text-base hover:text-base transition-colors :aria-label="$t('nav.toggle_theme')" @click="toggleDark()" />
      </CommonTooltip>
    </div>
  </footer>
</template>
