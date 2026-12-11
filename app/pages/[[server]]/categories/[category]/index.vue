<script setup lang="ts">
definePageMeta({
  name: 'souq-category-listings',
})

const route = useRoute()
</script>

<template>
  <SouqListings :category="route.params.category as string" />
</template>
