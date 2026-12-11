<script setup lang="ts">
import type { SouqOwnerState } from '~/composables/souq/api'
import { SOUQ_OWNER_STATES, souqAccountListingsPaginator } from '~/composables/souq/api'

/*
 * The seller's own listings: `/listings/mine`. Unlike the public search, the
 * seller reads every state here, the listings that ran out and the ones a
 * moderator hid included, so nothing they published silently disappears.
 */
definePageMeta({
  name: 'souq-listings-mine',
  middleware: 'auth',
})

const { t } = useI18n()
const { client } = useMasto()

useHydratedHead({
  title: () => t('souq.mine.title'),
})

const tabs = [
  { key: 'all', label: 'souq.mine.all', states: SOUQ_OWNER_STATES },
  { key: 'on_sale', label: 'souq.mine.on_sale', states: ['active', 'reserved'] },
  { key: 'sold', label: 'souq.mine.sold', states: ['sold'] },
  { key: 'expired', label: 'souq.mine.expired', states: ['expired'] },
  { key: 'hidden', label: 'souq.mine.hidden', states: ['hidden'] },
] as const satisfies readonly { key: string, label: string, states: readonly SouqOwnerState[] }[]

const selected = ref<typeof tabs[number]['key']>('all')
const states = computed(() => tabs.find(tab => tab.key === selected.value)!.states)

const paginator = computed(() => isHydrated.value && currentUser.value
  ? souqAccountListingsPaginator(client.value, currentUser.value.account.id, states.value)
  : undefined)
</script>

<template>
  <MainContent back>
    <template #title>
      <MainTitle icon="i-ri:price-tag-2-line">
        {{ t('souq.mine.title') }}
      </MainTitle>
    </template>

    <div flex="~ gap2 wrap" items-center px4 py3 border="b base" role="tablist" data-testid="souq-mine-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        role="tab"
        :aria-selected="selected === tab.key"
        rounded-full px3 py1 text-sm border="~ base"
        :class="selected === tab.key ? 'bg-active text-primary font-bold' : 'text-secondary hover:bg-active'"
        :data-testid="`souq-mine-tab-${tab.key}`"
        @click="selected = tab.key"
      >
        {{ t(tab.label) }}
      </button>
      <div flex-auto />
      <SouqPublishButton />
    </div>

    <TimelinePaginator
      v-if="paginator"
      :key="`${currentUser?.account.id}:${selected}`"
      :paginator="paginator"
      context="account"
      end-message="souq.mine.empty"
    />
    <TimelineSkeleton v-else />
  </MainContent>
</template>
