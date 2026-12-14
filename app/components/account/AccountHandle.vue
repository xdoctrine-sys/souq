<script setup lang="ts">
import type { mastodon } from 'masto'

const { account } = defineProps<{
  account: mastodon.v1.Account
}>()

// SUQ: `q/beny` for accounts of a SUQ server (region letter from the server
// registry); other servers keep the usual `@user@domain`.
const souqPrefix = computed(() => getSouqRegionPrefix(account))
const serverName = computed(() => getServerName(account))
</script>

<template>
  <p line-clamp-1 whitespace-pre-wrap break-all text-secondary-light leading-tight dir="ltr">
    <!-- fix: #274 only line-clamp-1 can be used here, using text-ellipsis is not valid -->
    <span v-if="souqPrefix" text-secondary data-testid="souq-handle">{{ getSouqHandle(account) }}</span>
    <template v-else>
      <span text-secondary>{{ getShortHandle(account) }}</span>
      <span v-if="serverName" text-secondary-light>@{{ serverName }}</span>
    </template>
  </p>
</template>
