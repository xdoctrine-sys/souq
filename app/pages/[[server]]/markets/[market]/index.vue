<script setup lang="ts">
definePageMeta({
  name: 'souq-market-listings',
})

const route = useRoute()
</script>

<template>
  <SouqListings :market="route.params.market as string" />
</template>
