<script setup lang="ts">
import type { SouqAttributeFilter, SouqFilters, SouqSort } from '~/composables/souq/filters'
import type { SouqLocationNode, SouqSchemaAttribute } from '~/types/souq'
import {
  countSouqFilters,
  emptySouqFilters,
  SOUQ_SORTS,
  souqAttributeVisible,
  souqAvailableOptions,
  souqFilterWidget,
} from '~/composables/souq/filters'
import { souqDisplayName } from '~/composables/souq/listing'

/*
 * Filter panel of the Listings tab (T14). Every attribute field comes from the
 * category schema: no attribute is known here. The panel edits a draft and
 * emits it on Apply, so a range is not searched at every key stroke.
 */
const { filters, attributes = [], locations = [], attributesHint = false, schemaUnavailable = false } = defineProps<{
  filters: SouqFilters
  /** Filterable attributes of the category schema; empty on a market page. */
  attributes?: SouqSchemaAttribute[]
  locations?: SouqLocationNode[]
  /** Market page: say that attribute filters live on the category pages. */
  attributesHint?: boolean
  schemaUnavailable?: boolean
}>()

const emit = defineEmits<{
  apply: [filters: SouqFilters]
}>()

const { t, locale } = useI18n()

const open = ref(false)
const draft = ref<SouqFilters>(clone(filters))

function clone(value: SouqFilters): SouqFilters {
  return JSON.parse(JSON.stringify(value))
}

watch(() => filters, value => draft.value = clone(value), { deep: true })

const activeCount = computed(() => countSouqFilters(filters))
const visibleAttributes = computed(() => attributes.filter(attribute => souqAttributeVisible(attribute, draft.value)))

function label(entry: { code: string, nameEn?: string | null, nameAr?: string | null }) {
  return souqDisplayName(entry, locale.value) ?? entry.code
}

function entry(code: string): SouqAttributeFilter {
  return (draft.value.attributes[code] ??= {})
}

function selected(code: string): string {
  return draft.value.attributes[code]?.options?.[0] ?? ''
}

function setSelected(code: string, value: string) {
  entry(code).options = value ? [value] : []
}

function toggleOption(code: string, option: string, checked: boolean) {
  const current = new Set(entry(code).options ?? [])
  if (checked)
    current.add(option)
  else
    current.delete(option)
  entry(code).options = [...current]
}

function setBound(code: string, key: 'gte' | 'lte', value: string) {
  entry(code)[key] = value.trim() || undefined
}

function setToggle(code: string, value: string) {
  entry(code).value = value === 'true' || value === 'false' ? value : undefined
}

function inputType(attribute: SouqSchemaAttribute) {
  return attribute.dataType === 'date' ? 'date' : 'number'
}

function bound(value: number | string | null) {
  return value === null || value === undefined ? undefined : String(value)
}

function apply() {
  emit('apply', clone(draft.value))
  open.value = false
}

function reset() {
  draft.value = { ...emptySouqFilters(), sort: draft.value.sort }
  apply()
}

function locationOptions(nodes: SouqLocationNode[], depth = 0): { code: string, text: string }[] {
  return nodes.flatMap(node => [
    { code: node.code, text: `${'  '.repeat(depth)}${label(node)}` },
    ...locationOptions(node.children ?? [], depth + 1),
  ])
}

const sortLabels: Record<SouqSort, string> = {
  newest: 'souq.browse.filters.sort_newest',
  price_asc: 'souq.browse.filters.sort_price_asc',
  price_desc: 'souq.browse.filters.sort_price_desc',
}

function setSort(value: string) {
  draft.value.sort = value as SouqSort
  // The sort applies at once: it does not narrow the results.
  emit('apply', { ...clone(filters), sort: draft.value.sort })
}
</script>

<template>
  <section border="b base" px4 py3 flex="~ col gap3" data-testid="souq-filter-panel">
    <div flex="~ gap2 wrap" items-center>
      <button
        type="button"
        btn-outline flex="~ gap2" items-center py1 px3 text-sm
        :aria-expanded="open"
        data-testid="souq-filter-toggle"
        @click="open = !open"
      >
        <span i-ri:equalizer-line />
        {{ t('souq.browse.filters.title') }}
        <span v-if="activeCount" rounded-full bg-primary text-on-primary text-xs px1.5 min-w-5 text-center>{{ activeCount }}</span>
      </button>
      <label flex="~ gap2" items-center text-sm text-secondary ms-auto>
        {{ t('souq.browse.filters.sort') }}
        <select
          :value="draft.sort"
          input-base py1 w-auto text-base
          data-testid="souq-filter-sort"
          @change="setSort(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="sort in SOUQ_SORTS" :key="sort" :value="sort">{{ t(sortLabels[sort]) }}</option>
        </select>
      </label>
    </div>

    <form v-if="open" flex="~ col gap4" @submit.prevent="apply">
      <div grid="~ cols-1 sm:cols-2 gap4">
        <label v-if="locations.length" flex="~ col gap1">
          <span text-sm font-bold>{{ t('souq.browse.filters.location') }}</span>
          <select v-model="draft.location" input-base data-testid="souq-filter-location">
            <option value="">{{ t('souq.browse.filters.any') }}</option>
            <option v-for="option in locationOptions(locations)" :key="option.code" :value="option.code">{{ option.text }}</option>
          </select>
        </label>

        <fieldset flex="~ col gap1">
          <legend text-sm font-bold mb1>
            {{ t('souq.browse.filters.price') }}
          </legend>
          <div flex="~ gap2">
            <input v-model.trim="draft.priceMin" input-base type="text" inputmode="decimal" :placeholder="t('souq.browse.filters.min')" :aria-label="`${t('souq.browse.filters.price')} ${t('souq.browse.filters.min')}`" data-testid="souq-filter-price-min">
            <input v-model.trim="draft.priceMax" input-base type="text" inputmode="decimal" :placeholder="t('souq.browse.filters.max')" :aria-label="`${t('souq.browse.filters.price')} ${t('souq.browse.filters.max')}`" data-testid="souq-filter-price-max">
          </div>
        </fieldset>

        <template v-for="attribute in visibleAttributes" :key="attribute.code">
          <label v-if="souqFilterWidget(attribute) === 'select'" flex="~ col gap1">
            <span text-sm font-bold>{{ label(attribute) }}</span>
            <select
              :value="selected(attribute.code)"
              input-base
              :data-testid="`souq-filter-attr-${attribute.code}`"
              @change="setSelected(attribute.code, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">{{ t('souq.browse.filters.any') }}</option>
              <option v-for="option in souqAvailableOptions(attribute, draft)" :key="option.code" :value="option.code">{{ label(option) }}</option>
            </select>
          </label>

          <fieldset v-else-if="souqFilterWidget(attribute) === 'multi_select'" flex="~ col gap1" :data-testid="`souq-filter-attr-${attribute.code}`">
            <legend text-sm font-bold mb1>
              {{ label(attribute) }}
            </legend>
            <div flex="~ gap-x4 gap-y1 wrap">
              <label v-for="option in souqAvailableOptions(attribute, draft)" :key="option.code" flex="~ gap1" items-center>
                <input
                  type="checkbox"
                  :checked="draft.attributes[attribute.code]?.options?.includes(option.code) ?? false"
                  @change="toggleOption(attribute.code, option.code, ($event.target as HTMLInputElement).checked)"
                >
                {{ label(option) }}
              </label>
            </div>
          </fieldset>

          <fieldset v-else-if="souqFilterWidget(attribute) === 'range'" flex="~ col gap1" :data-testid="`souq-filter-attr-${attribute.code}`">
            <legend text-sm font-bold mb1>
              {{ label(attribute) }}<span v-if="attribute.unit" text-secondary font-normal> ({{ attribute.unit }})</span>
            </legend>
            <div flex="~ gap2">
              <input
                :value="draft.attributes[attribute.code]?.gte ?? ''"
                input-base
                :type="inputType(attribute)"
                :min="bound(attribute.min)"
                :max="bound(attribute.max)"
                :placeholder="t('souq.browse.filters.min')"
                :aria-label="`${label(attribute)} ${t('souq.browse.filters.min')}`"
                @input="setBound(attribute.code, 'gte', ($event.target as HTMLInputElement).value)"
              >
              <input
                :value="draft.attributes[attribute.code]?.lte ?? ''"
                input-base
                :type="inputType(attribute)"
                :min="bound(attribute.min)"
                :max="bound(attribute.max)"
                :placeholder="t('souq.browse.filters.max')"
                :aria-label="`${label(attribute)} ${t('souq.browse.filters.max')}`"
                @input="setBound(attribute.code, 'lte', ($event.target as HTMLInputElement).value)"
              >
            </div>
          </fieldset>

          <label v-else-if="souqFilterWidget(attribute) === 'toggle'" flex="~ col gap1">
            <span text-sm font-bold>{{ label(attribute) }}</span>
            <select
              :value="draft.attributes[attribute.code]?.value ?? ''"
              input-base
              :data-testid="`souq-filter-attr-${attribute.code}`"
              @change="setToggle(attribute.code, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">{{ t('souq.browse.filters.any') }}</option>
              <option value="true">{{ t('souq.browse.filters.yes') }}</option>
              <option value="false">{{ t('souq.browse.filters.no') }}</option>
            </select>
          </label>
        </template>
      </div>

      <p v-if="attributesHint" text-sm text-secondary>
        {{ t('souq.browse.filters.attributes_hint') }}
      </p>
      <p v-if="schemaUnavailable" text-sm text-secondary>
        {{ t('souq.browse.filters.schema_unavailable') }}
      </p>

      <div flex="~ gap2" justify-end>
        <button type="button" btn-text data-testid="souq-filter-reset" @click="reset">
          {{ t('souq.browse.filters.reset') }}
        </button>
        <button type="submit" btn-solid data-testid="souq-filter-apply">
          {{ t('souq.browse.filters.apply') }}
        </button>
      </div>
    </form>
  </section>
</template>
