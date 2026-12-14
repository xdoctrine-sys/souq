<script setup lang="ts">
// SUQ: the copyright line closing the right column, under the footer links, as the
// Rivage template ends it ("… © 2026. All rights reserved" there). It used to sit under
// the sign-in block of the left column; the template keeps that column for the cards.
const buildInfo = useBuildInfo()
const year = new Date(buildInfo.time).getFullYear()
</script>

<template>
  <p px4 pb4 text-xs text-secondary-light>
    © {{ year }} {{ $t('app_name') }}
  </p>
</template>
