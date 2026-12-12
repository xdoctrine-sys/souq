<script setup lang="ts">
import type { mastodon } from 'masto'

/**
 * Rivage right column, "Popular SUQ".
 * Signed in: Mastodon's suggestions for this person (accounts their network follows,
 * staff picks, active local accounts), with "See more" opening Explore › For you.
 * Visitor: the most active local accounts of the public directory, unfolding in place.
 * When that list is empty (no account has opted into the directory yet), the authors
 * of the recent local posts are used instead, most followed first.
 * The list is fetched again every few minutes and when the tab comes back into view.
 */
const SHOWN = 5
const REFRESH_MS = 5 * 60 * 1000

const { client } = useMasto()
const { formatHumanReadableNumber } = useHumanReadableNumber()

const accounts = ref<mastodon.v1.Account[]>([])
const expanded = ref(false)
const signedIn = computed(() => !!currentUser.value)
const rows = computed(() => expanded.value ? accounts.value : accounts.value.slice(0, SHOWN))
const moreTo = computed(() => signedIn.value ? `/${currentServer.value}/explore/users` : undefined)

async function recentLocalAuthors(): Promise<mastodon.v1.Account[]> {
  const statuses = await client.value.v1.timelines.public.list({ local: true, limit: 40 })
  const byId = new Map<string, mastodon.v1.Account>()
  for (const status of statuses) {
    const account = (status.reblog ?? status).account
    if (account.id !== currentUser.value?.account.id)
      byId.set(account.id, account)
  }
  return [...byId.values()]
    .sort((a, b) => b.followersCount - a.followersCount)
    .slice(0, SHOWN * 2)
}

async function load() {
  try {
    const found = signedIn.value
      ? (await client.value.v2.suggestions.list({ limit: SHOWN * 2 })).map(s => s.account)
      : await client.value.v1.directory.list({ order: 'active', local: true, limit: SHOWN * 2 })
    accounts.value = found.length ? found : await recentLocalAuthors()
  }
  catch {
    // keep what is already shown
  }
}

onMounted(load)
watch(() => currentUser.value?.account.id, load)
useIntervalFn(load, REFRESH_MS)
const visibility = useDocumentVisibility()
watch(visibility, v => v === 'visible' && load())
</script>

<template>
  <SouqAsidePanel
    v-if="accounts.length"
    v-model:expanded="expanded"
    :title="$t('souq.aside.popular')"
    foldable
    :more="accounts.length > SHOWN"
    :more-to="moreTo"
    data-testid="aside-popular"
  >
    <ul mt-8px flex="~ col" gap-8px>
      <li v-for="account in rows" :key="account.id" flex items-center gap-8px>
        <NuxtLink :to="getAccountRoute(account)" shrink-0>
          <AccountAvatar :account="account" h-24px w-24px rounded-full />
        </NuxtLink>
        <div min-w-0 flex-1>
          <NuxtLink :to="getAccountRoute(account)" block truncate text-14px leading-20px font-semibold text-base hover:underline>
            <AccountDisplayName :account="account" />
          </NuxtLink>
          <p truncate text-12px leading-16px text-secondary>
            {{ $t('account.followers_count', [formatHumanReadableNumber(account.followersCount)], account.followersCount) }}
          </p>
        </div>
        <AccountFollowButton :account="account" compact accent />
      </li>
    </ul>
  </SouqAsidePanel>
</template>
