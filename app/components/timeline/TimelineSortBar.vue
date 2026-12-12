<script setup lang="ts">
/**
 * SUQ: the Rivage template's sort bar above the post column
 * ("✦ Best ▾ … Everywhere"). Its five sorts are the template's own, in its order;
 * Top and Rising are shown but not offered yet.
 */
export type TimelineSort = 'best' | 'hot' | 'new'

const sort = defineModel<TimelineSort>({ default: 'best' })
const { t } = useI18n()

const SORTS: { key: TimelineSort | 'top' | 'rising', icon: string, soon?: boolean }[] = [
  { key: 'best', icon: 'i-rivage:spark' },
  { key: 'hot', icon: 'i-rivage:popular' },
  { key: 'new', icon: 'i-rivage:news' },
  { key: 'top', icon: 'i-rivage:arrow-up', soon: true },
  { key: 'rising', icon: 'i-rivage:caret', soon: true },
]
</script>

<template>
  <div flex h-32px items-center gap-8px data-testid="timeline-sort-bar">
    <CommonDropdown placement="bottom-start" :distance="4" popper-class="timeline-sort-menu">
      <button
        type="button"
        flex h-32px items-center gap-4px rounded-full px-8px text-14px font-semibold text-base hover:bg-active
        aria-haspopup="listbox"
        :aria-label="t('souq.feed.sort_by')"
      >
        <span i-rivage:spark text-18px text-primary aria-hidden="true" />
        {{ t(`souq.feed.sort.${sort}`) }}
        <span i-rivage:chevron text-16px text-secondary aria-hidden="true" />
      </button>
      <template #popper>
        <ul role="listbox" :aria-label="t('souq.feed.sort_by')" w-224px py-4px>
          <li v-for="option in SORTS" :key="option.key">
            <SouqSoon v-if="option.soon">
              <button type="button" role="option" aria-selected="false" class="timeline-sort-option" text-soft>
                <span :class="option.icon" text-18px text-secondary aria-hidden="true" />
                {{ t(`souq.feed.sort.${option.key}`) }}
              </button>
            </SouqSoon>
            <button
              v-else
              v-close-popper
              type="button"
              role="option"
              :aria-selected="option.key === sort"
              class="timeline-sort-option"
              :class="option.key === sort ? 'text-base' : 'text-soft'"
              @click="sort = option.key as TimelineSort"
            >
              <span :class="option.icon" text-18px text-secondary aria-hidden="true" />
              {{ t(`souq.feed.sort.${option.key}`) }}
            </button>
          </li>
        </ul>
      </template>
    </CommonDropdown>
    <span ms-auto text-12px text-secondary>{{ t('souq.feed.scope') }}</span>
  </div>
</template>

<style>
.timeline-sort-menu .v-popper__inner {
  --at-apply: 'rounded-16px bg-raised shadow-lg';
}
.timeline-sort-menu .v-popper__arrow-container {
  display: none;
}
.timeline-sort-option {
  --at-apply: 'flex w-full items-center gap-8px px-12px py-8px text-start text-14px hover:bg-active';
}
</style>
