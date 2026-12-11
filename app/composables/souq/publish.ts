import type { SouqAttributeOption, SouqCategoryNode, SouqListingPriceMode, SouqListingPricePeriod, SouqSchemaAttribute } from '~/types/souq'

/*
 * Listing publication form (T15): the draft the form edits, the request body
 * of `POST /api/v1/souq/listings` (design section 5.1) and the mapping of the
 * 422 `details` back onto the form fields.
 *
 * Nothing here knows any attribute: the attribute fields come from the
 * effective schema of the chosen category, like the T14 filters.
 */

export const SOUQ_PRICE_MODES: SouqListingPriceMode[] = ['fixed', 'negotiable', 'on_request', 'free', 'none']
export const SOUQ_PRICED_MODES: SouqListingPriceMode[] = ['fixed', 'negotiable']
export const SOUQ_PRICE_PERIODS: SouqListingPricePeriod[] = ['once', 'day', 'week', 'month', 'year']
export const SOUQ_LISTING_VISIBILITIES = ['public', 'unlisted'] as const
export type SouqListingVisibility = typeof SOUQ_LISTING_VISIBILITIES[number]

/** Same limit as Souq::Listings::Input::MAX_TITLE_LENGTH. */
export const SOUQ_TITLE_MAX_LENGTH = 140

/**
 * The value of an attribute field as the form holds it: a string for every
 * single field (inputs and selects give strings; a boolean is `'true'`,
 * `'false'` or `''`) and a list for a multi option field.
 */
export type SouqAttributeDraftValue = string | string[]

export interface SouqListingDraft {
  category: string
  title: string
  priceMode: SouqListingPriceMode
  price: string
  /** Empty: the server's default currency. */
  currency: string
  pricePeriod: SouqListingPricePeriod
  location: string
  attributes: Record<string, SouqAttributeDraftValue>
  text: string
  visibility: SouqListingVisibility
  /** Ids of the photos already uploaded through `/api/v1/media`, in display order. */
  mediaIds: string[]
}

/** Field errors keyed by the request field names (`listing.price`, `listing.attributes.year`, ...). */
export type SouqFieldErrors = Record<string, string[]>

export interface SouqListingRequest {
  status: { status: string, visibility: SouqListingVisibility, media_ids?: string[] }
  listing: {
    category: string
    title: string
    price_mode: SouqListingPriceMode
    price?: string
    currency?: string
    price_period?: SouqListingPricePeriod
    location?: string
    attributes: { code: string, value: unknown }[]
  }
}

const DECIMAL = /^-?\d+(?:\.\d+)?$/
const INTEGER = /^-?\d+$/
const AMOUNT = /^\d+(?:\.\d+)?$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const NOT_ALPHANUMERIC = /[^a-z0-9]/gi

export function emptySouqListingDraft(category = ''): SouqListingDraft {
  return {
    category,
    title: '',
    priceMode: 'fixed',
    price: '',
    currency: '',
    pricePeriod: 'once',
    location: '',
    attributes: {},
    text: '',
    visibility: 'public',
    mediaIds: [],
  }
}

export function isSouqPricedMode(mode: SouqListingPriceMode): boolean {
  return SOUQ_PRICED_MODES.includes(mode)
}

export function souqAttributeField(code: string): string {
  return `listing.attributes.${code}`
}

/** The attributes of a schema in form order. */
export function souqFormAttributes(attributes: SouqSchemaAttribute[]): SouqSchemaAttribute[] {
  return [...attributes].sort((a, b) => a.position - b.position || a.code.localeCompare(b.code))
}

function single(value: SouqAttributeDraftValue | undefined): string {
  return typeof value === 'string' ? value : ''
}

function isEmpty(value: SouqAttributeDraftValue | undefined): boolean {
  return Array.isArray(value) ? value.length === 0 : !value || value.trim() === ''
}

/**
 * The options offered for an attribute. One that depends on a pilot (model ->
 * brand) offers only the options of the selected pilot option.
 */
export function souqFormOptions(attribute: SouqSchemaAttribute, draft: SouqListingDraft): SouqAttributeOption[] {
  const options = [...attribute.options].sort((a, b) => a.position - b.position)
  if (!attribute.dependsOn)
    return options

  const pilot = single(draft.attributes[attribute.dependsOn])
  return pilot ? options.filter(option => option.parentOption === pilot) : []
}

/**
 * Whether an attribute field is shown: its condition must hold (the server
 * compares the pilot value with `in`), and a dependent attribute waits for its
 * pilot.
 */
export function souqFormAttributeVisible(attribute: SouqSchemaAttribute, draft: SouqListingDraft): boolean {
  if (attribute.condition && !attribute.condition.in.includes(single(draft.attributes[attribute.condition.attribute])))
    return false
  if (attribute.dependsOn && !single(draft.attributes[attribute.dependsOn]))
    return false
  return true
}

/**
 * Drops the values the server would refuse because of another field: hidden
 * attributes (condition no longer true, pilot cleared) and options that do
 * not belong to the selected pilot option. Runs until nothing changes, since
 * clearing a pilot can hide its dependents.
 */
export function cleanSouqListingAttributes(draft: SouqListingDraft, attributes: SouqSchemaAttribute[]): Record<string, SouqAttributeDraftValue> {
  const byCode = new Map(attributes.map(attribute => [attribute.code, attribute]))
  let current = { ...draft.attributes }

  for (let pass = 0; pass <= attributes.length; pass++) {
    const view = { ...draft, attributes: current }
    const next: Record<string, SouqAttributeDraftValue> = {}
    for (const [code, value] of Object.entries(current)) {
      const attribute = byCode.get(code)
      if (!attribute || !souqFormAttributeVisible(attribute, view))
        continue
      if (attribute.options.length && (attribute.dataType === 'single_option' || attribute.dataType === 'multi_option')) {
        const allowed = new Set(souqFormOptions(attribute, view).map(option => option.code))
        if (Array.isArray(value))
          next[code] = value.filter(item => allowed.has(item))
        else
          next[code] = allowed.has(value) ? value : ''
      }
      else {
        next[code] = value
      }
    }
    const changed = JSON.stringify(next) !== JSON.stringify(current)
    current = next
    if (!changed)
      break
  }

  return current
}

/** The default values of a schema, for the attributes that have one. */
export function souqAttributeDefaults(attributes: SouqSchemaAttribute[]): Record<string, SouqAttributeDraftValue> {
  const defaults: Record<string, SouqAttributeDraftValue> = {}
  for (const attribute of attributes) {
    const value = attribute.defaultValue
    if (value === null || value === undefined)
      continue
    if (attribute.dataType === 'multi_option')
      defaults[attribute.code] = Array.isArray(value) ? value.map(String) : []
    else
      defaults[attribute.code] = String(value)
  }
  return defaults
}

type Converted = { value: unknown } | { error: string }

/** The JSON value the server expects for an attribute (Souq::Schema::Typing). */
function convertAttribute(attribute: SouqSchemaAttribute, raw: SouqAttributeDraftValue): Converted {
  if (attribute.dataType === 'multi_option')
    return { value: Array.isArray(raw) ? raw : [raw] }

  const value = single(raw).trim()
  switch (attribute.dataType) {
    case 'integer':
      return INTEGER.test(value) ? { value: Number.parseInt(value, 10) } : { error: 'integer' }
    case 'decimal':
      return DECIMAL.test(value) ? { value } : { error: 'number' }
    case 'boolean':
      return value === 'true' || value === 'false' ? { value: value === 'true' } : { error: 'invalid' }
    case 'date':
      return DATE.test(value) ? { value } : { error: 'date' }
    default:
      return { value }
  }
}

function outOfBounds(attribute: SouqSchemaAttribute, value: unknown): boolean {
  if (attribute.dataType !== 'integer' && attribute.dataType !== 'decimal')
    return false
  const number = Number(value)
  const min = attribute.min === null || attribute.min === undefined ? undefined : Number(attribute.min)
  const max = attribute.max === null || attribute.max === undefined ? undefined : Number(attribute.max)
  return (min !== undefined && number < min) || (max !== undefined && number > max)
}

/**
 * Checks what the browser can check before sending. The keys are the ones the
 * server uses, so a client error and a server error land on the same field.
 * The values are message keys of `souq.publish.errors`.
 */
export function validateSouqListingDraft(
  draft: SouqListingDraft,
  context: { attributes: SouqSchemaAttribute[], categoryListable: boolean },
): SouqFieldErrors {
  const errors: SouqFieldErrors = {}
  const add = (field: string, message: string) => (errors[field] ??= []).push(message)

  if (!draft.category)
    add('listing.category', 'required')
  else if (!context.categoryListable)
    add('listing.category', 'not_listable')

  const title = draft.title.trim()
  if (!title)
    add('listing.title', 'required')
  else if (title.length > SOUQ_TITLE_MAX_LENGTH)
    add('listing.title', 'too_long')

  if (isSouqPricedMode(draft.priceMode)) {
    if (!draft.price.trim())
      add('listing.price', 'required')
    else if (!AMOUNT.test(draft.price.trim()))
      add('listing.price', 'number')
  }

  const view = { ...draft, attributes: cleanSouqListingAttributes(draft, context.attributes) }
  for (const attribute of context.attributes) {
    if (!souqFormAttributeVisible(attribute, view))
      continue
    const raw = view.attributes[attribute.code]
    const field = souqAttributeField(attribute.code)
    if (isEmpty(raw)) {
      if (attribute.required)
        add(field, 'required')
      continue
    }
    const converted = convertAttribute(attribute, raw!)
    if ('error' in converted)
      add(field, converted.error)
    else if (outOfBounds(attribute, converted.value))
      add(field, 'out_of_bounds')
  }

  return errors
}

/** The body of `POST /api/v1/souq/listings` (design section 5.1). */
export function buildSouqListingRequest(draft: SouqListingDraft, attributes: SouqSchemaAttribute[]): SouqListingRequest {
  const priced = isSouqPricedMode(draft.priceMode)
  const values = cleanSouqListingAttributes(draft, attributes)

  const list: { code: string, value: unknown }[] = []
  for (const attribute of attributes) {
    const raw = values[attribute.code]
    if (raw === undefined || isEmpty(raw) || !souqFormAttributeVisible(attribute, { ...draft, attributes: values }))
      continue
    const converted = convertAttribute(attribute, raw)
    // An invalid value is sent as typed: the server then names the field.
    list.push({ code: attribute.code, value: 'error' in converted ? raw : converted.value })
  }

  return {
    status: {
      status: draft.text.trim(),
      visibility: draft.visibility,
      ...(draft.mediaIds.length ? { media_ids: [...draft.mediaIds] } : {}),
    },
    listing: {
      category: draft.category,
      title: draft.title.trim(),
      price_mode: draft.priceMode,
      ...(priced
        ? {
            price: draft.price.trim(),
            ...(draft.currency.trim() ? { currency: draft.currency.trim().toUpperCase() } : {}),
            price_period: draft.pricePeriod,
          }
        : {}),
      ...(draft.location ? { location: draft.location } : {}),
      attributes: list,
    },
  }
}

/** `listing.attributes.mileage_km`, `listingAttributesMileageKm`, ... -> `listingattributesmileagekm`. */
function fieldKey(field: string): string {
  return field.replace(NOT_ALPHANUMERIC, '').toLowerCase()
}

/**
 * Maps the `details` of a 422 back onto the form fields. masto camelCases the
 * keys of every response, error bodies included (`listing.price` arrives as
 * `listingPrice`), so the keys are compared without case and punctuation.
 * Messages that match no field are returned in `other`.
 */
export function souqServerFieldErrors(details: unknown, fields: string[]): { fields: SouqFieldErrors, other: string[] } {
  const result: { fields: SouqFieldErrors, other: string[] } = { fields: {}, other: [] }
  if (!details || typeof details !== 'object')
    return result

  const byKey = new Map(fields.map(field => [fieldKey(field), field]))
  for (const [key, raw] of Object.entries(details as Record<string, unknown>)) {
    const messages = (Array.isArray(raw) ? raw : [raw]).map(item => (typeof item === 'object' && item !== null && 'error' in item) ? String((item as { error: unknown }).error) : String(item))
    const field = byKey.get(fieldKey(key))
    if (field)
      (result.fields[field] ??= []).push(...messages)
    else
      result.other.push(...messages.map(message => `${key}: ${message}`))
  }
  return result
}

/** Every field of the form, for `souqServerFieldErrors`. */
export function souqListingFields(attributes: SouqSchemaAttribute[]): string[] {
  return [
    'listing.category',
    'listing.title',
    'listing.price_mode',
    'listing.price',
    'listing.currency',
    'listing.price_period',
    'listing.location',
    'listing.attributes',
    'status.status',
    'status.visibility',
    'status.media_ids',
    ...attributes.map(attribute => souqAttributeField(attribute.code)),
  ]
}

/**
 * The selects of the category picker: one per level, from the root to the
 * current category, plus the children of the current category when it has
 * any. `selected` is the code chosen at that level, or `''`.
 */
export function souqCategoryLevels(tree: SouqCategoryNode[], path: SouqCategoryNode[]): { options: SouqCategoryNode[], selected: string }[] {
  const levels = [{ options: tree, selected: path[0]?.code ?? '' }]
  path.forEach((node, index) => {
    if (node.children?.length)
      levels.push({ options: node.children, selected: path[index + 1]?.code ?? '' })
  })
  return levels
}
