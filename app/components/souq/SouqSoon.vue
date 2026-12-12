<script setup lang="ts">
/**
 * Wraps a control the Rivage template shows but SUQ does not offer yet
 * (downvote, award, some sorts): a click shows "Coming soon" instead of acting.
 */
const { t } = useI18n()
</script>

<template>
  <CommonTooltip :content="t('souq.feed.soon')" :triggers="['click']" placement="top">
    <slot />
  </CommonTooltip>
</template>
