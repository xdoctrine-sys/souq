<script setup lang="ts">
import { souqFeedPaginator, souqPaginatorWithNotFound } from '~/composables/souq/api'

/*
 * Discussions tab of a market or a category page (T16 feed, decision Q13):
 * public posts of this server tagged with a category hashtag of the subtree,
 * without a listing. When the server turned the feed off it answers 404, and
 * the tab says so instead of showing an error.
 */
const { market, category } = defineProps<{
  market?: string
  category?: string
}>()

const { t } = useI18n()
const { client } = useMasto()
const unavailable = ref(false)

const paginator = computed(() => isHydrated.value
  ? souqPaginatorWithNotFound(souqFeedPaginator(client.value, { market, category }), () => unavailable.value = true)
  : undefined)
</script>

<template>
  <div>
    <p v-if="unavailable" p5 text-secondary text-center data-testid="souq-discussions-unavailable">
      {{ t('souq.browse.discussions_unavailable') }}
    </p>
    <template v-else>
      <p px4 py3 text-sm text-secondary border="b base">
        {{ t('souq.browse.discussions_hint') }}
      </p>
      <TimelinePaginator
        v-if="paginator"
        :key="`${market}:${category}`"
        :paginator="paginator"
        context="public"
        end-message="souq.browse.no_discussions"
      />
    </template>
  </div>
</template>
