<script setup lang="ts">
import type { mastodon } from 'masto'
import type { SouqFieldErrors, SouqListingDraft } from '~/composables/souq/publish'
import type { SouqCategoryNode, SouqLocationNode, SouqSchemaAttribute } from '~/types/souq'
import { createSouqListing } from '~/composables/souq/api'
import { findSouqCategory } from '~/composables/souq/filters'
import { souqDisplayName } from '~/composables/souq/listing'
import {
  buildSouqListingRequest,
  cleanSouqListingAttributes,
  emptySouqListingDraft,
  isSouqPricedMode,
  SOUQ_LISTING_VISIBILITIES,
  SOUQ_PRICE_MODES,
  SOUQ_PRICE_PERIODS,
  SOUQ_TITLE_MAX_LENGTH,
  souqAttributeDefaults,
  souqAttributeField,
  souqCategoryLevels,
  souqFormAttributes,
  souqFormAttributeVisible,
  souqFormOptions,
  souqListingFields,
  souqServerFieldErrors,
  validateSouqListingDraft,
} from '~/composables/souq/publish'
import { useSouqSchema } from '~/composables/souq/taxonomy'

/*
 * Listing publication form (T15). The category is picked level by level in
 * the taxonomy tree; the attribute fields come from the effective schema of
 * the chosen category, so no attribute is known here. Errors, from the
 * browser or from the server's 422, are shown under their field.
 */
const { categories, locations = [], initialCategory = '' } = defineProps<{
  categories: SouqCategoryNode[]
  locations?: SouqLocationNode[]
  initialCategory?: string
}>()

const emit = defineEmits<{
  published: [status: mastodon.v1.Status]
}>()

const { t, locale } = useI18n()
const { client } = useMasto()

const draft = ref<SouqListingDraft>(emptySouqListingDraft())
const path = ref<SouqCategoryNode[]>([])
const errors = ref<SouqFieldErrors>({})
const generalErrors = ref<string[]>([])
const submitting = ref(false)
const photos = ref<mastodon.v1.MediaAttachment[]>([])
const uploadingPhotos = ref(false)

watch(photos, (value) => {
  draft.value.mediaIds = value.map(photo => photo.id)
  clearError('status.media_ids')
})

watch(
  () => [categories, initialCategory] as const,
  ([tree, code]) => {
    if (path.value.length || !code)
      return
    const found = findSouqCategory(tree, code)
    if (found)
      path.value = [...found.ancestors, found.category]
  },
  { immediate: true },
)

const selectedCategory = computed(() => path.value.at(-1))
const listableCategory = computed(() => selectedCategory.value?.listable ? selectedCategory.value.code : undefined)
const levels = computed(() => souqCategoryLevels(categories, path.value))

const { schema, unavailable: schemaUnavailable, pending: schemaPending } = useSouqSchema(() => listableCategory.value)
const attributes = computed<SouqSchemaAttribute[]>(() => souqFormAttributes(schema.value?.attributes ?? []))
const visibleAttributes = computed(() => attributes.value.filter(attribute => souqFormAttributeVisible(attribute, draft.value)))

watch(selectedCategory, (category) => {
  draft.value.category = category?.code ?? ''
  clearError('listing.category')
}, { immediate: true })

// A new schema: keep the values it still accepts, then fill its defaults.
watch(schema, (value) => {
  if (!value)
    return
  const list = souqFormAttributes(value.attributes)
  const kept = cleanSouqListingAttributes(draft.value, list)
  draft.value.attributes = { ...souqAttributeDefaults(list), ...kept }
})

const priced = computed(() => isSouqPricedMode(draft.value.priceMode))

function selectCategory(level: number, code: string) {
  const options = levels.value[level]?.options ?? []
  const node = options.find(option => option.code === code)
  path.value = node ? [...path.value.slice(0, level), node] : path.value.slice(0, level)
}

function label(entry: { code: string, nameEn?: string | null, nameAr?: string | null }) {
  return souqDisplayName(entry, locale.value) ?? entry.code
}

function locationOptions(nodes: SouqLocationNode[], depth = 0): { code: string, text: string }[] {
  return nodes.flatMap(node => [
    { code: node.code, text: `${'  '.repeat(depth)}${label(node)}` },
    ...locationOptions(node.children ?? [], depth + 1),
  ])
}

function singleValue(code: string): string {
  const value = draft.value.attributes[code]
  return typeof value === 'string' ? value : ''
}

function setValue(code: string, value: string) {
  draft.value.attributes = cleanSouqListingAttributes(
    { ...draft.value, attributes: { ...draft.value.attributes, [code]: value } },
    attributes.value,
  )
  clearError(souqAttributeField(code))
}

function multiValue(code: string): string[] {
  const value = draft.value.attributes[code]
  return Array.isArray(value) ? value : []
}

function toggleOption(code: string, option: string, checked: boolean) {
  const current = new Set(multiValue(code))
  if (checked)
    current.add(option)
  else
    current.delete(option)
  draft.value.attributes = { ...draft.value.attributes, [code]: [...current] }
  clearError(souqAttributeField(code))
}

function clearError(field: string) {
  if (errors.value[field]) {
    const { [field]: _, ...rest } = errors.value
    errors.value = rest
  }
}

/** Server messages are English; the common ones are shown translated. */
const SERVER_MESSAGES: Record<string, string> = {
  'is required': 'required',
  'is out of bounds': 'out_of_bounds',
  'has the wrong type': 'invalid',
  'is not a known option': 'invalid',
  'is not listable': 'not_listable',
  'is not active': 'inactive',
  'does not exist': 'inactive',
  'is not an allowed currency': 'currency',
}
const CLIENT_MESSAGES = new Set(['required', 'too_long', 'number', 'integer', 'date', 'invalid', 'out_of_bounds', 'not_listable', 'inactive', 'currency'])

function message(text: string): string {
  const key = CLIENT_MESSAGES.has(text) ? text : SERVER_MESSAGES[text]
  return key ? t(`souq.publish.errors.${key}`) : text
}

function fieldErrors(field: string): string[] {
  return (errors.value[field] ?? []).map(message)
}

function inputType(attribute: SouqSchemaAttribute) {
  if (attribute.dataType === 'date')
    return 'date'
  return attribute.dataType === 'integer' || attribute.dataType === 'decimal' ? 'number' : 'text'
}

function bound(value: number | string | null) {
  return value === null || value === undefined ? undefined : String(value)
}

function focusFirstError() {
  nextTick(() => document.querySelector<HTMLElement>('[data-souq-invalid="true"]')?.focus())
}

async function submit() {
  generalErrors.value = []
  const clientErrors = validateSouqListingDraft(draft.value, {
    attributes: attributes.value,
    categoryListable: Boolean(listableCategory.value),
  })
  errors.value = clientErrors
  if (Object.keys(clientErrors).length) {
    focusFirstError()
    return
  }

  submitting.value = true
  try {
    const status = await createSouqListing(client.value, buildSouqListingRequest(draft.value, attributes.value))
    emit('published', status)
  }
  catch (error) {
    const http = error as { statusCode?: number, details?: unknown, message?: string }
    if (http.statusCode === 422 && http.details) {
      const mapped = souqServerFieldErrors(http.details, souqListingFields(attributes.value))
      errors.value = mapped.fields
      generalErrors.value = mapped.other
      focusFirstError()
    }
    else {
      generalErrors.value = [http.message || t('souq.publish.failed')]
    }
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <form flex="~ col gap5" px4 py4 novalidate data-testid="souq-listing-form" @submit.prevent="submit">
    <div v-if="generalErrors.length" role="alert" border="~ red-500/50 rounded" bg-red-500:10 text-red-600 dark:text-red-400 px3 py2 text-sm data-testid="souq-form-errors">
      <p font-bold>
        {{ t('souq.publish.failed') }}
      </p>
      <p v-for="item in generalErrors" :key="item">
        {{ message(item) }}
      </p>
    </div>

    <!-- Category -->
    <fieldset flex="~ col gap2" data-testid="souq-field-category">
      <legend text-sm font-bold mb1>
        {{ t('souq.publish.category') }} <span text-red-500 aria-hidden="true">*</span>
      </legend>
      <select
        v-for="(level, index) in levels"
        :key="index"
        :value="level.selected"
        input-base
        :aria-label="t('souq.publish.category_level', [index + 1])"
        :data-souq-invalid="index === 0 && !!errors['listing.category']"
        :data-testid="`souq-category-level-${index}`"
        @change="selectCategory(index, ($event.target as HTMLSelectElement).value)"
      >
        <option value="">
          {{ index === 0 ? t('souq.publish.category_choose') : t('souq.publish.category_refine') }}
        </option>
        <option v-for="option in level.options" :key="option.code" :value="option.code">
          {{ label(option) }}
        </option>
      </select>
      <p v-if="selectedCategory && !selectedCategory.listable && !errors['listing.category']" text-sm text-secondary>
        {{ t('souq.publish.category_not_listable') }}
      </p>
      <p v-for="item in fieldErrors('listing.category')" :key="item" text-sm text-red-600 dark:text-red-400 data-testid="souq-error-listing.category">
        {{ item }}
      </p>
    </fieldset>

    <!-- Title -->
    <label flex="~ col gap1">
      <span text-sm font-bold>{{ t('souq.publish.title') }} <span text-red-500 aria-hidden="true">*</span></span>
      <input
        v-model="draft.title"
        input-base
        type="text"
        :maxlength="SOUQ_TITLE_MAX_LENGTH"
        :aria-invalid="!!errors['listing.title']"
        :data-souq-invalid="!!errors['listing.title']"
        data-testid="souq-field-title"
        @input="clearError('listing.title')"
      >
      <p v-for="item in fieldErrors('listing.title')" :key="item" text-sm text-red-600 dark:text-red-400 data-testid="souq-error-listing.title">
        {{ item }}
      </p>
    </label>

    <!-- Photos -->
    <SouqListingPhotos v-model="photos" v-model:busy="uploadingPhotos" :errors="fieldErrors('status.media_ids')" />

    <!-- Price -->
    <fieldset flex="~ col gap2">
      <legend text-sm font-bold mb1>
        {{ t('souq.publish.price') }}
      </legend>
      <select v-model="draft.priceMode" input-base :aria-label="t('souq.publish.price_mode')" data-testid="souq-field-price-mode" @change="clearError('listing.price_mode')">
        <option v-for="mode in SOUQ_PRICE_MODES" :key="mode" :value="mode">
          {{ t(`souq.publish.price_modes.${mode}`) }}
        </option>
      </select>
      <p v-for="item in fieldErrors('listing.price_mode')" :key="item" text-sm text-red-600 dark:text-red-400>
        {{ item }}
      </p>
      <div v-if="priced" grid="~ cols-1 sm:cols-3 gap2">
        <label flex="~ col gap1">
          <span text-sm>{{ t('souq.publish.amount') }} <span text-red-500 aria-hidden="true">*</span></span>
          <input
            v-model.trim="draft.price"
            input-base
            type="text"
            inputmode="decimal"
            dir="ltr"
            :aria-invalid="!!errors['listing.price']"
            :data-souq-invalid="!!errors['listing.price']"
            data-testid="souq-field-price"
            @input="clearError('listing.price')"
          >
          <span v-for="item in fieldErrors('listing.price')" :key="item" text-sm text-red-600 dark:text-red-400 data-testid="souq-error-listing.price">
            {{ item }}
          </span>
        </label>
        <label flex="~ col gap1">
          <span text-sm>{{ t('souq.publish.currency') }}</span>
          <input
            v-model.trim="draft.currency"
            input-base
            type="text"
            maxlength="3"
            dir="ltr"
            :placeholder="t('souq.publish.currency_default')"
            :data-souq-invalid="!!errors['listing.currency']"
            data-testid="souq-field-currency"
            @input="clearError('listing.currency')"
          >
          <span v-for="item in fieldErrors('listing.currency')" :key="item" text-sm text-red-600 dark:text-red-400>
            {{ item }}
          </span>
        </label>
        <label flex="~ col gap1">
          <span text-sm>{{ t('souq.publish.period') }}</span>
          <select v-model="draft.pricePeriod" input-base data-testid="souq-field-price-period" @change="clearError('listing.price_period')">
            <option v-for="period in SOUQ_PRICE_PERIODS" :key="period" :value="period">
              {{ t(`souq.publish.periods.${period}`) }}
            </option>
          </select>
          <span v-for="item in fieldErrors('listing.price_period')" :key="item" text-sm text-red-600 dark:text-red-400>
            {{ item }}
          </span>
        </label>
      </div>
    </fieldset>

    <!-- Location -->
    <label v-if="locations.length" flex="~ col gap1">
      <span text-sm font-bold>{{ t('souq.publish.location') }}</span>
      <select v-model="draft.location" input-base :data-souq-invalid="!!errors['listing.location']" data-testid="souq-field-location" @change="clearError('listing.location')">
        <option value="">{{ t('souq.publish.location_none') }}</option>
        <option v-for="option in locationOptions(locations)" :key="option.code" :value="option.code">{{ option.text }}</option>
      </select>
      <span v-for="item in fieldErrors('listing.location')" :key="item" text-sm text-red-600 dark:text-red-400 data-testid="souq-error-listing.location">
        {{ item }}
      </span>
    </label>

    <!-- Attributes of the category schema -->
    <section v-if="listableCategory" flex="~ col gap4" data-testid="souq-attributes">
      <h2 text-sm font-bold border="b base" pb1>
        {{ t('souq.publish.details') }}
      </h2>
      <p v-if="schemaPending" text-sm text-secondary>
        {{ t('state.loading') }}
      </p>
      <p v-else-if="schemaUnavailable" text-sm text-secondary>
        {{ t('souq.publish.schema_unavailable') }}
      </p>
      <p v-for="item in fieldErrors('listing.attributes')" :key="item" text-sm text-red-600 dark:text-red-400>
        {{ item }}
      </p>
      <div v-if="visibleAttributes.length" grid="~ cols-1 sm:cols-2 gap4">
        <template v-for="attribute in visibleAttributes" :key="attribute.code">
          <fieldset v-if="attribute.dataType === 'multi_option'" flex="~ col gap1" :data-testid="`souq-attr-${attribute.code}`">
            <legend text-sm font-bold mb1>
              {{ label(attribute) }} <span v-if="attribute.required" text-red-500 aria-hidden="true">*</span>
            </legend>
            <div flex="~ gap-x4 gap-y1 wrap">
              <label v-for="option in souqFormOptions(attribute, draft)" :key="option.code" flex="~ gap1" items-center>
                <input
                  type="checkbox"
                  :checked="multiValue(attribute.code).includes(option.code)"
                  @change="toggleOption(attribute.code, option.code, ($event.target as HTMLInputElement).checked)"
                >
                {{ label(option) }}
              </label>
            </div>
            <span v-for="item in fieldErrors(souqAttributeField(attribute.code))" :key="item" text-sm text-red-600 dark:text-red-400 :data-testid="`souq-error-attr-${attribute.code}`">
              {{ item }}
            </span>
          </fieldset>

          <label v-else flex="~ col gap1">
            <span text-sm font-bold>
              {{ label(attribute) }}<span v-if="attribute.unit" text-secondary font-normal> ({{ attribute.unit }})</span>
              <span v-if="attribute.required" text-red-500 aria-hidden="true"> *</span>
            </span>
            <select
              v-if="attribute.dataType === 'single_option'"
              :value="singleValue(attribute.code)"
              input-base
              :aria-invalid="!!errors[souqAttributeField(attribute.code)]"
              :data-souq-invalid="!!errors[souqAttributeField(attribute.code)]"
              :data-testid="`souq-attr-${attribute.code}`"
              @change="setValue(attribute.code, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">{{ t('souq.publish.choose') }}</option>
              <option v-for="option in souqFormOptions(attribute, draft)" :key="option.code" :value="option.code">{{ label(option) }}</option>
            </select>
            <select
              v-else-if="attribute.dataType === 'boolean'"
              :value="singleValue(attribute.code)"
              input-base
              :aria-invalid="!!errors[souqAttributeField(attribute.code)]"
              :data-souq-invalid="!!errors[souqAttributeField(attribute.code)]"
              :data-testid="`souq-attr-${attribute.code}`"
              @change="setValue(attribute.code, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">{{ t('souq.publish.choose') }}</option>
              <option value="true">{{ t('souq.browse.filters.yes') }}</option>
              <option value="false">{{ t('souq.browse.filters.no') }}</option>
            </select>
            <input
              v-else
              :value="singleValue(attribute.code)"
              input-base
              :type="inputType(attribute)"
              :step="attribute.dataType === 'decimal' ? 'any' : undefined"
              :min="bound(attribute.min)"
              :max="bound(attribute.max)"
              :maxlength="attribute.maxLength ?? undefined"
              :aria-invalid="!!errors[souqAttributeField(attribute.code)]"
              :data-souq-invalid="!!errors[souqAttributeField(attribute.code)]"
              :data-testid="`souq-attr-${attribute.code}`"
              @input="setValue(attribute.code, ($event.target as HTMLInputElement).value)"
            >
            <span v-for="item in fieldErrors(souqAttributeField(attribute.code))" :key="item" text-sm text-red-600 dark:text-red-400 :data-testid="`souq-error-attr-${attribute.code}`">
              {{ item }}
            </span>
          </label>
        </template>
      </div>
    </section>

    <!-- Status text and visibility -->
    <label flex="~ col gap1">
      <span text-sm font-bold>{{ t('souq.publish.text') }}</span>
      <textarea
        v-model="draft.text"
        input-base
        rows="5"
        :placeholder="t('souq.publish.text_placeholder')"
        :data-souq-invalid="!!errors['status.status']"
        data-testid="souq-field-text"
        @input="clearError('status.status')"
      />
      <span text-xs text-secondary>{{ t('souq.publish.text_hint') }}</span>
      <span v-for="item in fieldErrors('status.status')" :key="item" text-sm text-red-600 dark:text-red-400 data-testid="souq-error-status.status">
        {{ item }}
      </span>
    </label>

    <label flex="~ col gap1">
      <span text-sm font-bold>{{ t('souq.publish.visibility') }}</span>
      <select v-model="draft.visibility" input-base data-testid="souq-field-visibility" @change="clearError('status.visibility')">
        <option v-for="visibility in SOUQ_LISTING_VISIBILITIES" :key="visibility" :value="visibility">
          {{ t(`visibility.${visibility}`) }}
        </option>
      </select>
      <span v-for="item in fieldErrors('status.visibility')" :key="item" text-sm text-red-600 dark:text-red-400>
        {{ item }}
      </span>
    </label>

    <div flex justify-end>
      <button type="submit" btn-solid :disabled="submitting || uploadingPhotos" data-testid="souq-publish-submit">
        {{ submitting ? t('state.publishing') : t('souq.publish.submit') }}
      </button>
    </div>
  </form>
</template>
