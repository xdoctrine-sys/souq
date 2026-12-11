import type { SouqCategoryNode, SouqSchemaAttribute } from '../../../app/types/souq'
import { describe, expect, it } from 'vitest'
import {
  countSouqFilters,
  emptySouqFilters,
  findSouqCategory,
  parseSouqFilters,
  sanitizeSouqFilters,
  souqAttributeVisible,
  souqAvailableOptions,
  souqFilterableAttributes,
  souqFiltersToRouteQuery,
  souqFilterWidget,
  souqListingsQuery,
} from '../../../app/composables/souq/filters'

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

function option(code: string, parentOption: string | null = null, position = 0) {
  return { code, nameEn: code, nameAr: code, parentOption, position }
}

// A schema shaped like the server's, with every widget, a dependent attribute
// (model -> brand) and a conditional one (rent_period while transaction_type = rent).
const schema: SouqSchemaAttribute[] = [
  attribute({ code: 'year', dataType: 'integer', widget: 'range', position: 10, min: 1960, max: 2027 }),
  attribute({ code: 'brand', dataType: 'single_option', widget: 'select', position: 20, options: [option('toyota'), option('nissan', null, 1)] }),
  attribute({ code: 'model', dataType: 'single_option', widget: 'select', position: 30, dependsOn: 'brand', options: [option('prado', 'toyota'), option('land_cruiser', 'toyota'), option('patrol', 'nissan')] }),
  attribute({ code: 'features', dataType: 'multi_option', widget: 'multi_select', position: 40, options: [option('sunroof'), option('camera')] }),
  attribute({ code: 'furnished', dataType: 'boolean', widget: 'toggle', position: 50 }),
  attribute({ code: 'transaction_type', dataType: 'single_option', widget: 'select', position: 5, options: [option('sale'), option('rent')] }),
  attribute({ code: 'rent_period', dataType: 'single_option', widget: 'select', position: 60, condition: { attribute: 'transaction_type', in: ['rent'] }, options: [option('monthly'), option('yearly')] }),
  attribute({ code: 'available_on', dataType: 'date', widget: 'range', position: 70 }),
  attribute({ code: 'notes', dataType: 'text', widget: null, position: 80 }),
  attribute({ code: 'vin', dataType: 'single_option', widget: 'none', position: 90 }),
  attribute({ code: 'hidden_flag', dataType: 'boolean', searchable: false, position: 95 }),
]

describe('souq filter widgets', () => {
  it('only keeps searchable, non text attributes with a widget, in schema order', () => {
    expect(souqFilterableAttributes(schema).map(entry => entry.code)).toEqual([
      'transaction_type',
      'year',
      'brand',
      'model',
      'features',
      'furnished',
      'rent_period',
      'available_on',
    ])
  })

  it('falls back to the natural widget of the data type', () => {
    expect(souqFilterWidget(attribute({ code: 'a', dataType: 'decimal' }))).toBe('range')
    expect(souqFilterWidget(attribute({ code: 'a', dataType: 'multi_option' }))).toBe('multi_select')
    expect(souqFilterWidget(attribute({ code: 'a', dataType: 'boolean' }))).toBe('toggle')
    // A widget the type cannot use is ignored.
    expect(souqFilterWidget(attribute({ code: 'a', dataType: 'integer', widget: 'select' }))).toBe('range')
  })
})

describe('souq filters in the URL', () => {
  it('reads the API parameter names from the page query', () => {
    const filters = parseSouqFilters({
      'sort': 'price_asc',
      'location': 'doha',
      'price_min': '1000',
      'price_max': '60000',
      'attr[year][gte]': '2018',
      'attr[year][lte]': '2022',
      'attr[brand][]': ['toyota', 'nissan'],
      'attr[furnished]': 'true',
      'attr[transaction_type]': 'rent',
      'unrelated': 'kept',
    })

    expect(filters).toEqual({
      sort: 'price_asc',
      location: 'doha',
      priceMin: '1000',
      priceMax: '60000',
      attributes: {
        year: { gte: '2018', lte: '2022' },
        brand: { options: ['toyota', 'nissan'] },
        furnished: { value: 'true' },
        transaction_type: { options: ['rent'] },
      },
    })
  })

  it('ignores an unknown sort', () => {
    expect(parseSouqFilters({ sort: 'cheapest' }).sort).toBe('newest')
  })

  it('round-trips through the route query and keeps foreign keys', () => {
    const filters = parseSouqFilters({ 'attr[brand][]': 'toyota', 'price_max': '5' })
    const query = souqFiltersToRouteQuery(filters, { 'other': 'x', 'attr[old][]': 'gone', 'sort': 'price_desc' })
    expect(query).toEqual({ 'other': 'x', 'attr[brand][]': ['toyota'], 'price_max': '5' })
    expect(parseSouqFilters(query as Record<string, string | string[]>)).toEqual(filters)
  })
})

describe('souq dependent and conditional attributes', () => {
  it('hides a dependent attribute until its pilot has a value, then narrows its options', () => {
    const model = schema.find(entry => entry.code === 'model')!
    const none = emptySouqFilters()
    expect(souqAttributeVisible(model, none)).toBe(false)

    const toyota = { ...none, attributes: { brand: { options: ['toyota'] } } }
    expect(souqAttributeVisible(model, toyota)).toBe(true)
    expect(souqAvailableOptions(model, toyota).map(entry => entry.code)).toEqual(['prado', 'land_cruiser'])
  })

  it('shows a conditional attribute only while its pilot holds an allowed option', () => {
    const rentPeriod = schema.find(entry => entry.code === 'rent_period')!
    expect(souqAttributeVisible(rentPeriod, emptySouqFilters())).toBe(false)
    expect(souqAttributeVisible(rentPeriod, { ...emptySouqFilters(), attributes: { transaction_type: { options: ['sale'] } } })).toBe(false)
    expect(souqAttributeVisible(rentPeriod, { ...emptySouqFilters(), attributes: { transaction_type: { options: ['rent'] } } })).toBe(true)
  })
})

describe('souq filter sanitizing', () => {
  const attributes = souqFilterableAttributes(schema)

  it('drops unknown attributes, unknown options, bad bounds and bad amounts', () => {
    const filters = sanitizeSouqFilters({
      sort: 'newest',
      location: 'nowhere',
      priceMin: 'abc',
      priceMax: '60000.50',
      attributes: {
        unknown: { options: ['x'] },
        notes: { options: ['x'] },
        brand: { options: ['toyota', 'tesla'] },
        year: { gte: '2018', lte: 'soon' },
        available_on: { gte: '2026-01-01' },
        furnished: { value: 'false' },
      },
    }, attributes, new Set(['doha']))

    expect(filters).toEqual({
      sort: 'newest',
      location: '',
      priceMin: '',
      priceMax: '60000.50',
      attributes: {
        brand: { options: ['toyota'] },
        year: { gte: '2018' },
        available_on: { gte: '2026-01-01' },
        furnished: { value: 'false' },
      },
    })
  })

  it('drops a dependent or conditional filter whose pilot is gone', () => {
    const filters = sanitizeSouqFilters({
      ...emptySouqFilters(),
      attributes: {
        brand: { options: ['tesla'] },
        model: { options: ['prado'] },
        transaction_type: { options: ['sale'] },
        rent_period: { options: ['monthly'] },
      },
    }, attributes)

    expect(filters.attributes).toEqual({ transaction_type: { options: ['sale'] } })
  })

  it('keeps a model of the selected brand only', () => {
    const filters = sanitizeSouqFilters({
      ...emptySouqFilters(),
      attributes: { brand: { options: ['nissan'] }, model: { options: ['prado', 'patrol'] } },
    }, attributes)

    expect(filters.attributes.model).toEqual({ options: ['patrol'] })
  })

  it('counts the active filters, price as one', () => {
    expect(countSouqFilters({ ...emptySouqFilters(), sort: 'price_asc', location: 'doha', priceMin: '1', priceMax: '2', attributes: { year: { gte: '2018' } } })).toBe(3)
  })
})

describe('souq listing search query', () => {
  const filters = {
    ...emptySouqFilters(),
    sort: 'price_desc' as const,
    priceMax: '60000',
    attributes: { brand: { options: ['toyota', 'nissan'] }, year: { gte: '2018' }, furnished: { value: 'true' as const } },
  }

  it('sends the attribute filters with the Rails syntax for a category', () => {
    const query = souqListingsQuery({ category: 'vehicles__cars' }, filters)
    expect(decodeURIComponent(query).split('&')).toEqual([
      'category=vehicles__cars',
      'sort=price_desc',
      'price_max=60000',
      'attr[brand][]=toyota',
      'attr[brand][]=nissan',
      'attr[furnished]=true',
      'attr[year][gte]=2018',
    ])
  })

  it('never sends attribute filters for a market (the API needs a category)', () => {
    const query = decodeURIComponent(souqListingsQuery({ market: 'motors' }, filters))
    expect(query).toBe('market=motors&sort=price_desc&price_max=60000')
  })
})

describe('souq category lookup', () => {
  const tree: SouqCategoryNode[] = [
    {
      code: 'vehicles',
      nameEn: 'Vehicles',
      nameAr: 'مركبات',
      path: ['vehicles'],
      depth: 0,
      listable: false,
      children: [
        { code: 'vehicles__cars', nameEn: 'Cars', nameAr: 'سيارات', path: ['vehicles', 'vehicles__cars'], depth: 1, listable: true, children: [] },
      ],
    },
  ]

  it('finds a category and its ancestors', () => {
    const found = findSouqCategory(tree, 'vehicles__cars')
    expect(found?.category.nameEn).toBe('Cars')
    expect(found?.ancestors.map(entry => entry.code)).toEqual(['vehicles'])
    expect(findSouqCategory(tree, 'boats')).toBeUndefined()
  })
})
