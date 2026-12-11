<script setup lang="ts">
definePageMeta({
  name: 'souq-category-discussions',
})

const route = useRoute()
</script>

<template>
  <SouqDiscussions :category="route.params.category as string" />
</template>
