import type { SouqCategoryNode, SouqSchemaAttribute } from '../../../app/types/souq'
import { describe, expect, it } from 'vitest'
import {
  buildSouqListingRequest,
  cleanSouqListingAttributes,
  emptySouqListingDraft,
  souqAttributeDefaults,
  souqCategoryLevels,
  souqFormAttributeVisible,
  souqFormOptions,
  souqListingFields,
  souqServerFieldErrors,
  validateSouqListingDraft,
} from '../../../app/composables/souq/publish'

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

const schema = [
  attribute({ code: 'brand', dataType: 'single_option', required: true, position: 1, options: [option('toyota'), option('nissan')] }),
  attribute({ code: 'model', dataType: 'single_option', position: 2, dependsOn: 'brand', options: [option('land_cruiser', 'toyota'), option('patrol', 'nissan')] }),
  attribute({ code: 'year', dataType: 'integer', required: true, position: 3, min: 1950, max: 2030 }),
  attribute({ code: 'engine_l', dataType: 'decimal', position: 4 }),
  attribute({ code: 'transaction_type', dataType: 'single_option', position: 5, options: [option('sale'), option('rent')] }),
  attribute({ code: 'rent_period', dataType: 'single_option', required: true, position: 6, condition: { attribute: 'transaction_type', in: ['rent'] }, options: [option('monthly')] }),
  attribute({ code: 'warranty', dataType: 'boolean', position: 7 }),
  attribute({ code: 'features', dataType: 'multi_option', position: 8, options: [option('sunroof'), option('gps')] }),
  attribute({ code: 'first_registration', dataType: 'date', position: 9 }),
]

function draft(overrides: Partial<ReturnType<typeof emptySouqListingDraft>> = {}) {
  return { ...emptySouqListingDraft('cars'), title: 'Land Cruiser 2019', price: '145000', ...overrides }
}

describe('souq publish: conditional and dependent attributes', () => {
  it('shows a dependent attribute only with its pilot, with the pilot options', () => {
    const model = schema[1]!
    expect(souqFormAttributeVisible(model, draft())).toBe(false)
    const withBrand = draft({ attributes: { brand: 'toyota' } })
    expect(souqFormAttributeVisible(model, withBrand)).toBe(true)
    expect(souqFormOptions(model, withBrand).map(item => item.code)).toEqual(['land_cruiser'])
  })

  it('shows a conditional attribute only while its condition holds', () => {
    const rentPeriod = schema[5]!
    expect(souqFormAttributeVisible(rentPeriod, draft({ attributes: { transaction_type: 'sale' } }))).toBe(false)
    expect(souqFormAttributeVisible(rentPeriod, draft({ attributes: { transaction_type: 'rent' } }))).toBe(true)
  })

  it('drops values the server would refuse after a pilot change', () => {
    const cleaned = cleanSouqListingAttributes(draft({
      attributes: { brand: 'nissan', model: 'land_cruiser', transaction_type: 'sale', rent_period: 'monthly', unknown: 'x' },
    }), schema)
    expect(cleaned).toEqual({ brand: 'nissan', model: '', transaction_type: 'sale' })
  })

  it('fills the schema defaults as form strings', () => {
    expect(souqAttributeDefaults([
      attribute({ code: 'year', dataType: 'integer', defaultValue: 2020 }),
      attribute({ code: 'features', dataType: 'multi_option', defaultValue: ['gps'] }),
      attribute({ code: 'warranty', dataType: 'boolean', defaultValue: false }),
    ])).toEqual({ year: '2020', features: ['gps'], warranty: 'false' })
  })
})

describe('souq publish: client validation', () => {
  const context = { attributes: schema, categoryListable: true }

  it('requires the category, the title, the price and the visible required attributes', () => {
    const errors = validateSouqListingDraft({ ...emptySouqListingDraft(), attributes: { transaction_type: 'rent' } }, context)
    expect(errors).toEqual({
      'listing.category': ['required'],
      'listing.title': ['required'],
      'listing.price': ['required'],
      'listing.attributes.brand': ['required'],
      'listing.attributes.year': ['required'],
      'listing.attributes.rent_period': ['required'],
    })
  })

  it('refuses a category that is not listable', () => {
    expect(validateSouqListingDraft(draft(), { ...context, categoryListable: false })['listing.category']).toEqual(['not_listable'])
  })

  it('checks number formats and bounds', () => {
    const errors = validateSouqListingDraft(draft({ price: '12,5', attributes: { brand: 'toyota', year: '1800', engine_l: 'abc' } }), context)
    expect(errors).toEqual({
      'listing.price': ['number'],
      'listing.attributes.year': ['out_of_bounds'],
      'listing.attributes.engine_l': ['number'],
    })
  })

  it('does not require a price without a priced mode', () => {
    const errors = validateSouqListingDraft(draft({ priceMode: 'on_request', price: '', attributes: { brand: 'toyota', year: '2019' } }), context)
    expect(errors).toEqual({})
  })
})

describe('souq publish: request body', () => {
  it('builds the body of design section 5.1 with typed attribute values', () => {
    const body = buildSouqListingRequest(draft({
      priceMode: 'negotiable',
      currency: 'qar',
      location: 'doha__west_bay',
      text: '  Very clean  ',
      visibility: 'unlisted',
      attributes: {
        brand: 'toyota',
        model: 'land_cruiser',
        year: '2019',
        engine_l: '4.5',
        transaction_type: 'sale',
        rent_period: 'monthly',
        warranty: 'true',
        features: ['gps'],
        first_registration: '2019-03-01',
      },
    }), schema)

    expect(body).toEqual({
      status: { status: 'Very clean', visibility: 'unlisted' },
      listing: {
        category: 'cars',
        title: 'Land Cruiser 2019',
        price_mode: 'negotiable',
        price: '145000',
        currency: 'QAR',
        price_period: 'once',
        location: 'doha__west_bay',
        attributes: [
          { code: 'brand', value: 'toyota' },
          { code: 'model', value: 'land_cruiser' },
          { code: 'year', value: 2019 },
          { code: 'engine_l', value: '4.5' },
          { code: 'transaction_type', value: 'sale' },
          { code: 'warranty', value: true },
          { code: 'features', value: ['gps'] },
          { code: 'first_registration', value: '2019-03-01' },
        ],
      },
    })
  })

  it('sends the uploaded photos as status media ids', () => {
    expect(buildSouqListingRequest(draft({ mediaIds: ['11', '12'] }), schema).status).toEqual({ status: '', visibility: 'public', media_ids: ['11', '12'] })
  })

  it('sends no price, currency or period without a priced mode, and no empty value', () => {
    const body = buildSouqListingRequest(draft({ priceMode: 'free', price: '10', currency: 'QAR', pricePeriod: 'month', attributes: { brand: '', features: [] } }), schema)
    expect(body.listing).toEqual({ category: 'cars', title: 'Land Cruiser 2019', price_mode: 'free', attributes: [] })
  })
})

describe('souq publish: server errors', () => {
  const fields = souqListingFields(schema)

  it('maps the camelCased keys masto gives back onto the form fields', () => {
    const result = souqServerFieldErrors({
      listingPrice: ['is required'],
      listingAttributesYear: ['is out of bounds'],
      listingAttributesRentPeriod: ['is not allowed while the condition is false'],
      statusVisibility: ['must be public or unlisted'],
      listingAttributes: ['must be a list of {code, value} objects'],
    }, fields)

    expect(result.fields).toEqual({
      'listing.price': ['is required'],
      'listing.attributes.year': ['is out of bounds'],
      'listing.attributes.rent_period': ['is not allowed while the condition is false'],
      'status.visibility': ['must be public or unlisted'],
      'listing.attributes': ['must be a list of {code, value} objects'],
    })
    expect(result.other).toEqual([])
  })

  it('keeps the raw server keys too, and reports unknown keys apart', () => {
    const result = souqServerFieldErrors({ 'listing.title': ['is required'], 'status.scheduled_at': ['is not supported for listings'] }, fields)
    expect(result.fields).toEqual({ 'listing.title': ['is required'] })
    expect(result.other).toEqual(['status.scheduled_at: is not supported for listings'])
  })
})

describe('souq publish: category picker', () => {
  const cars: SouqCategoryNode = { code: 'cars', nameEn: 'Cars', nameAr: 'سيارات', path: ['vehicles', 'cars'], depth: 1, listable: true, children: [] }
  const vehicles: SouqCategoryNode = { code: 'vehicles', nameEn: 'Vehicles', nameAr: 'مركبات', path: ['vehicles'], depth: 0, listable: false, children: [cars] }

  it('adds one select per level, and one more while the category has children', () => {
    expect(souqCategoryLevels([vehicles], [])).toEqual([{ options: [vehicles], selected: '' }])
    expect(souqCategoryLevels([vehicles], [vehicles])).toEqual([
      { options: [vehicles], selected: 'vehicles' },
      { options: [cars], selected: '' },
    ])
    expect(souqCategoryLevels([vehicles], [vehicles, cars])).toHaveLength(2)
  })
})
