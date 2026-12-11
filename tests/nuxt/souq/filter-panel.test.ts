import type { SouqFilters } from '~/composables/souq/filters'
import type { SouqSchemaAttribute } from '~/types/souq'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import SouqFilterPanel from '~/components/souq/SouqFilterPanel.vue'
import { emptySouqFilters, souqFilterableAttributes } from '~/composables/souq/filters'
import { isHydrated } from '~/composables/vue'
import ar from '../../../locales/ar.json'
import en from '../../../locales/en.json'

// The SOUQ `t()` wrapper returns an empty string until the app is hydrated.
isHydrated.value = true

const createI18nForTest = createI18n as unknown as (options: Record<string, unknown>) => ReturnType<typeof createI18n>

function makeI18n(locale: 'en-US' | 'ar-EG' = 'en-US') {
  return createI18nForTest({ legacy: false, locale, fallbackLocale: 'en-US', messages: { 'ar-EG': ar, 'en-US': en } })
}

function attribute(overrides: Partial<SouqSchemaAttribute> & Pick<SouqSchemaAttribute, 'code' | 'dataType'>): SouqSchemaAttribute {
  return {
    nameEn: overrides.code,
    nameAr: overrides.code,
    required: false,
    widget: null,
    unit: null,
    min: null,
    max: null,
    maxLength: null,
    defaultValue: null,
    searchable: true,
    position: 0,
    dependsOn: null,
    condition: null,
    options: [],
    ...overrides,
  }
}

const option = (code: string, nameAr = code) => ({ code, nameEn: code, nameAr, parentOption: null, position: 0 })

const schema = souqFilterableAttributes([
  attribute({ code: 'transaction_type', nameEn: 'Transaction', dataType: 'single_option', widget: 'select', position: 1, options: [option('sale'), option('rent', 'إيجار')] }),
  attribute({ code: 'rent_period', dataType: 'single_option', widget: 'select', position: 2, condition: { attribute: 'transaction_type', in: ['rent'] }, options: [option('monthly')] }),
  attribute({ code: 'bedrooms', nameEn: 'Bedrooms', nameAr: 'غرف النوم', dataType: 'integer', widget: 'range', position: 3, min: 0, max: 20 }),
  attribute({ code: 'bills_included', dataType: 'boolean', widget: 'toggle', position: 4 }),
  attribute({ code: 'amenities', dataType: 'multi_option', widget: 'multi_select', position: 5, options: [option('pool'), option('gym')] }),
  attribute({ code: 'description', dataType: 'text', position: 6 }),
])

function mountPanel(filters: SouqFilters = emptySouqFilters(), locale: 'en-US' | 'ar-EG' = 'en-US') {
  return mount(SouqFilterPanel, {
    props: { filters, attributes: schema, locations: [{ code: 'doha', nameEn: 'Doha', nameAr: 'الدوحة', kind: 'region', children: [] }] },
    global: { plugins: [makeI18n(locale)], stubs: { NuxtLink: true } },
  })
}

async function openPanel(wrapper: ReturnType<typeof mountPanel>) {
  await wrapper.find('[data-testid="souq-filter-toggle"]').trigger('click')
  await nextTick()
}

describe('souq filter panel', () => {
  it('builds one field per filterable schema attribute, nothing hard-coded', async () => {
    const wrapper = mountPanel()
    await openPanel(wrapper)

    expect(wrapper.find('[data-testid="souq-filter-attr-transaction_type"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="souq-filter-attr-bedrooms"]').findAll('input')).toHaveLength(2)
    expect(wrapper.find('[data-testid="souq-filter-attr-bills_included"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="souq-filter-attr-amenities"]').findAll('input[type="checkbox"]')).toHaveLength(2)
    // Free text has no search filter.
    expect(wrapper.find('[data-testid="souq-filter-attr-description"]').exists()).toBe(false)
  })

  it('shows a conditional field only once its pilot holds an allowed option', async () => {
    const wrapper = mountPanel()
    await openPanel(wrapper)
    expect(wrapper.find('[data-testid="souq-filter-attr-rent_period"]').exists()).toBe(false)

    await wrapper.find('[data-testid="souq-filter-attr-transaction_type"]').setValue('rent')
    expect(wrapper.find('[data-testid="souq-filter-attr-rent_period"]').exists()).toBe(true)

    await wrapper.find('[data-testid="souq-filter-attr-transaction_type"]').setValue('sale')
    expect(wrapper.find('[data-testid="souq-filter-attr-rent_period"]').exists()).toBe(false)
  })

  it('emits the draft on apply', async () => {
    const wrapper = mountPanel()
    await openPanel(wrapper)
    await wrapper.find('[data-testid="souq-filter-attr-transaction_type"]').setValue('rent')
    const [min] = wrapper.find('[data-testid="souq-filter-attr-bedrooms"]').findAll('input')
    await min!.setValue('2')
    await wrapper.find('[data-testid="souq-filter-attr-bills_included"]').setValue('true')
    await wrapper.find('[data-testid="souq-filter-attr-amenities"]').find('input').setValue(true)
    await wrapper.find('[data-testid="souq-filter-location"]').setValue('doha')
    await wrapper.find('[data-testid="souq-filter-price-max"]').setValue('9000')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('apply')?.[0]?.[0]).toEqual({
      sort: 'newest',
      location: 'doha',
      priceMin: '',
      priceMax: '9000',
      attributes: {
        transaction_type: { options: ['rent'] },
        bedrooms: { gte: '2' },
        bills_included: { value: 'true' },
        amenities: { options: ['pool'] },
      },
    })
  })

  it('applies the sort at once, and reset keeps it', async () => {
    const wrapper = mountPanel({ ...emptySouqFilters(), location: 'doha' })
    await wrapper.find('[data-testid="souq-filter-sort"]').setValue('price_asc')
    expect(wrapper.emitted('apply')?.[0]?.[0]).toMatchObject({ sort: 'price_asc', location: 'doha' })

    await openPanel(wrapper)
    await wrapper.find('[data-testid="souq-filter-reset"]').trigger('click')
    expect(wrapper.emitted('apply')?.[1]?.[0]).toEqual({ ...emptySouqFilters(), sort: 'price_asc' })
  })

  it('shows the active filter count and the arabic labels', async () => {
    const wrapper = mountPanel({ ...emptySouqFilters(), location: 'doha', attributes: { bedrooms: { gte: '2' } } }, 'ar-EG')
    expect(wrapper.find('[data-testid="souq-filter-toggle"]').text()).toContain('2')
    expect(wrapper.find('[data-testid="souq-filter-toggle"]').text()).toContain('المرشحات')
    await openPanel(wrapper)
    expect(wrapper.text()).toContain('غرف النوم')
  })
})
