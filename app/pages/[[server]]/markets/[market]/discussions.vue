<script setup lang="ts">
definePageMeta({
  name: 'souq-market-discussions',
})

const route = useRoute()
</script>

<template>
  <SouqDiscussions :market="route.params.market as string" />
</template>
