<script setup lang="ts">
import type { mastodon } from 'masto'

/**
 * Rivage right column, "Popular SUQ": the most active local accounts of the
 * server's public directory, each with a Join (follow) pill.
 */
const SHOWN = 5

const { client } = useMasto()
const { formatHumanReadableNumber } = useHumanReadableNumber()

const accounts = ref<mastodon.v1.Account[]>([])
const expanded = ref(false)
const rows = computed(() => expanded.value ? accounts.value : accounts.value.slice(0, SHOWN))

onMounted(async () => {
  try {
    accounts.value = await client.value.v1.directory.list({ order: 'active', local: true, limit: SHOWN * 2 })
  }
  catch {
    accounts.value = []
  }
})
</script>

<template>
  <SouqAsidePanel
    v-if="accounts.length"
    v-model:expanded="expanded"
    :title="$t('souq.aside.popular')"
    foldable
    :more="accounts.length > SHOWN"
    data-testid="aside-popular"
  >
    <ul mt-2 flex="~ col" gap-2>
      <li v-for="account in rows" :key="account.id" flex items-center gap-2>
        <NuxtLink :to="getAccountRoute(account)" shrink-0>
          <AccountAvatar :account="account" h-6 w-6 rounded-full />
        </NuxtLink>
        <div min-w-0 flex-1>
          <NuxtLink :to="getAccountRoute(account)" block truncate text-14px leading-5 font-semibold text-base hover:underline>
            <AccountDisplayName :account="account" />
          </NuxtLink>
          <p truncate text-12px leading-4 text-secondary>
            {{ $t('account.followers_count', [formatHumanReadableNumber(account.followersCount)], account.followersCount) }}
          </p>
        </div>
        <AccountFollowButton :account="account" compact accent />
      </li>
    </ul>
  </SouqAsidePanel>
</template>
