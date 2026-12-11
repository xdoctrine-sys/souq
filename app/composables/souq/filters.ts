import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type {
  SouqAttributeOption,
  SouqCategoryNode,
  SouqFilterWidget,
  SouqLocationNode,
  SouqSchemaAttribute,
  SouqTaxonomy,
} from '~/types/souq'

/*
 * Listing search filters of the market and category pages (T14).
 *
 * The page URL uses the very same parameter names as the search API
 * (`GET /api/v1/souq/listings`, design section 6.3): `sort`, `location`,
 * `price_min`, `price_max`, `attr[brand][]=toyota`, `attr[year][gte]=2018`,
 * `attr[furnished]=true`. A filtered page can therefore be shared, and the
 * API query is the page query minus what the current schema does not accept.
 *
 * Nothing here knows any attribute: the filters come from the category schema.
 */

export const SOUQ_SORTS = ['newest', 'price_asc', 'price_desc'] as const
export type SouqSort = typeof SOUQ_SORTS[number]

/** The filter of one attribute; which fields are used depends on its widget. */
export interface SouqAttributeFilter {
  /** Option codes (`select`, `multi_select`). */
  options?: string[]
  /** Lower and upper bounds, inclusive (`range`). */
  gte?: string
  lte?: string
  /** `'true'` or `'false'` (`toggle`). */
  value?: 'true' | 'false'
}

export interface SouqFilters {
  sort: SouqSort
  location: string
  priceMin: string
  priceMax: string
  attributes: Record<string, SouqAttributeFilter>
}

export type SouqEffectiveWidget = Exclude<SouqFilterWidget, 'none'>

const NUMBER = /^-?\d+(?:\.\d+)?$/
const AMOUNT = /^\d+(?:\.\d+)?$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const ATTRIBUTE_KEY = /^attr\[([^\]]+)\](?:\[(gte|lte)?\])?$/

export function emptySouqFilters(): SouqFilters {
  return { sort: 'newest', location: '', priceMin: '', priceMax: '', attributes: {} }
}

function firstString(value: LocationQuery[string] | undefined): string {
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' ? first.trim() : ''
}

function allStrings(value: LocationQuery[string] | undefined): string[] {
  const list = Array.isArray(value) ? value : [value]
  return list.filter((item): item is string => typeof item === 'string' && item.trim() !== '').map(item => item.trim())
}

/** Reads the filters of a page URL. Unknown keys are ignored; nothing is validated yet. */
export function parseSouqFilters(query: LocationQuery): SouqFilters {
  const filters = emptySouqFilters()
  const sort = firstString(query.sort)
  if ((SOUQ_SORTS as readonly string[]).includes(sort))
    filters.sort = sort as SouqSort
  filters.location = firstString(query.location)
  filters.priceMin = firstString(query.price_min)
  filters.priceMax = firstString(query.price_max)

  for (const [key, value] of Object.entries(query)) {
    const match = ATTRIBUTE_KEY.exec(key)
    if (!match)
      continue

    const [, code, bound] = match as unknown as [string, string, 'gte' | 'lte' | undefined]
    const entry = (filters.attributes[code] ??= {})
    if (bound) {
      entry[bound] = firstString(value)
    }
    else if (key.endsWith('[]')) {
      entry.options = [...(entry.options ?? []), ...allStrings(value)]
    }
    else {
      const single = firstString(value)
      if (single === 'true' || single === 'false')
        entry.value = single
      else if (single)
        entry.options = [...(entry.options ?? []), single]
    }
  }

  return filters
}

/** The query parameters of a set of filters, empty values left out (page URL and API). */
export function souqFilterParams(filters: SouqFilters): Record<string, string | string[]> {
  const params: Record<string, string | string[]> = {}
  if (filters.sort !== 'newest')
    params.sort = filters.sort
  if (filters.location)
    params.location = filters.location
  if (filters.priceMin)
    params.price_min = filters.priceMin
  if (filters.priceMax)
    params.price_max = filters.priceMax

  for (const code of Object.keys(filters.attributes).sort()) {
    const entry = filters.attributes[code]!
    if (entry.options?.length)
      params[`attr[${code}][]`] = [...entry.options]
    if (entry.gte)
      params[`attr[${code}][gte]`] = entry.gte
    if (entry.lte)
      params[`attr[${code}][lte]`] = entry.lte
    if (entry.value)
      params[`attr[${code}]`] = entry.value
  }

  return params
}

/** Page URL query: the filters, plus any key of the current query they do not own. */
export function souqFiltersToRouteQuery(filters: SouqFilters, current: LocationQuery = {}): LocationQueryRaw {
  const kept = Object.fromEntries(
    Object.entries(current).filter(([key]) => !['sort', 'location', 'price_min', 'price_max'].includes(key) && !ATTRIBUTE_KEY.test(key)),
  )
  return { ...kept, ...souqFilterParams(filters) }
}

/** Encodes parameters the way Rails reads them (`a[]=x&a[]=y`), keys kept as is. */
export function encodeSouqQuery(params: Record<string, string | string[] | undefined>): string {
  return Object.entries(params)
    .flatMap(([key, value]) => (Array.isArray(value) ? value : [value]).filter(item => item !== undefined && item !== '').map(item => `${encodeURIComponent(key)}=${encodeURIComponent(item!)}`))
    .join('&')
}

/**
 * Query string of `GET /api/v1/souq/listings` for a market or a category.
 * Attribute filters are only sent for a category: the API refuses them
 * otherwise. Call `sanitizeSouqFilters` first so the API never answers 422.
 */
export function souqListingsQuery(scope: { market?: string, category?: string }, filters: SouqFilters): string {
  const params: Record<string, string | string[]> = {}
  if (scope.category)
    params.category = scope.category
  else if (scope.market)
    params.market = scope.market

  const filterParams = souqFilterParams(scope.category ? filters : { ...filters, attributes: {} })
  return encodeSouqQuery({ ...params, ...filterParams })
}

/**
 * The widget a schema attribute is filtered with, or `null` when it is not a
 * filter: not searchable, `none`, or a free text attribute (the search API
 * has no text filter).
 */
export function souqFilterWidget(attribute: SouqSchemaAttribute): SouqEffectiveWidget | null {
  if (!attribute.searchable || attribute.widget === 'none' || attribute.dataType === 'text')
    return null

  const fallback: Record<Exclude<SouqSchemaAttribute['dataType'], 'text'>, SouqEffectiveWidget> = {
    single_option: 'select',
    multi_option: 'multi_select',
    integer: 'range',
    decimal: 'range',
    date: 'range',
    boolean: 'toggle',
  }
  const natural = fallback[attribute.dataType]
  const widget = attribute.widget ?? natural

  // A widget the data type cannot use (a range on options, ...) falls back.
  const compatible: Record<SouqEffectiveWidget, SouqSchemaAttribute['dataType'][]> = {
    select: ['single_option', 'multi_option'],
    multi_select: ['single_option', 'multi_option'],
    range: ['integer', 'decimal', 'date'],
    toggle: ['boolean'],
  }
  return compatible[widget].includes(attribute.dataType) ? widget : natural
}

/** The filterable attributes of a schema, in schema order. */
export function souqFilterableAttributes(attributes: SouqSchemaAttribute[]): SouqSchemaAttribute[] {
  return [...attributes]
    .filter(attribute => souqFilterWidget(attribute) !== null)
    .sort((a, b) => a.position - b.position || a.code.localeCompare(b.code))
}

/**
 * The options offered for an attribute. When it depends on a pilot attribute
 * (model -> brand), only the options of the selected pilot options are kept,
 * and none at all while no pilot option is selected.
 */
export function souqAvailableOptions(attribute: SouqSchemaAttribute, filters: SouqFilters): SouqAttributeOption[] {
  const options = [...attribute.options].sort((a, b) => a.position - b.position)
  if (!attribute.dependsOn)
    return options

  const pilot = filters.attributes[attribute.dependsOn]?.options ?? []
  return options.filter(option => option.parentOption !== null && pilot.includes(option.parentOption))
}

/**
 * Whether an attribute is shown with the current filters: its condition
 * (`transaction_type` in `sale`, ...) must hold, and an attribute depending on
 * a pilot needs a selected pilot option first.
 */
export function souqAttributeVisible(attribute: SouqSchemaAttribute, filters: SouqFilters): boolean {
  if (attribute.condition) {
    const pilot = filters.attributes[attribute.condition.attribute]?.options ?? []
    if (!pilot.some(code => attribute.condition!.in.includes(code)))
      return false
  }
  if (attribute.dependsOn && souqAvailableOptions(attribute, filters).length === 0)
    return false

  return true
}

function validBound(attribute: SouqSchemaAttribute, value: string | undefined): string | undefined {
  if (!value)
    return undefined
  const pattern = attribute.dataType === 'date' ? DATE : NUMBER
  return pattern.test(value) ? value : undefined
}

function sanitizeAttribute(attribute: SouqSchemaAttribute, entry: SouqAttributeFilter, filters: SouqFilters): SouqAttributeFilter | undefined {
  switch (souqFilterWidget(attribute)) {
    case 'select':
    case 'multi_select': {
      const allowed = new Set(souqAvailableOptions(attribute, filters).map(option => option.code))
      const options = [...new Set(entry.options ?? [])].filter(code => allowed.has(code))
      return options.length ? { options } : undefined
    }
    case 'range': {
      const gte = validBound(attribute, entry.gte)
      const lte = validBound(attribute, entry.lte)
      return gte || lte ? { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) } : undefined
    }
    case 'toggle':
      return entry.value ? { value: entry.value } : undefined
    default:
      return undefined
  }
}

/**
 * Keeps only the filters the API accepts for this schema: known, visible
 * attributes, known options and well-formed bounds and amounts. A stale or
 * hand-edited URL then still shows results instead of an error. Dropping a
 * pilot can hide its dependents, so it runs until nothing changes.
 */
export function sanitizeSouqFilters(filters: SouqFilters, attributes: SouqSchemaAttribute[], locationCodes?: Set<string>): SouqFilters {
  let current: SouqFilters = {
    ...filters,
    location: filters.location && (!locationCodes || locationCodes.has(filters.location)) ? filters.location : '',
    priceMin: AMOUNT.test(filters.priceMin) ? filters.priceMin : '',
    priceMax: AMOUNT.test(filters.priceMax) ? filters.priceMax : '',
    attributes: { ...filters.attributes },
  }
  const byCode = new Map(attributes.map(attribute => [attribute.code, attribute]))

  for (let pass = 0; pass <= attributes.length; pass++) {
    const next: Record<string, SouqAttributeFilter> = {}
    for (const [code, entry] of Object.entries(current.attributes)) {
      const attribute = byCode.get(code)
      if (!attribute || !souqAttributeVisible(attribute, current))
        continue
      const clean = sanitizeAttribute(attribute, entry, current)
      if (clean)
        next[code] = clean
    }
    const changed = JSON.stringify(next) !== JSON.stringify(current.attributes)
    current = { ...current, attributes: next }
    if (!changed)
      break
  }

  return current
}

/** Number of active filters, for the button badge (the sort is not a filter). */
export function countSouqFilters(filters: SouqFilters): number {
  let count = 0
  if (filters.location)
    count++
  if (filters.priceMin || filters.priceMax)
    count++
  count += Object.keys(filters.attributes).length
  return count
}

/** A category of the tree and its ancestors (root first), or `undefined`. */
export function findSouqCategory(tree: SouqCategoryNode[], code: string): { category: SouqCategoryNode, ancestors: SouqCategoryNode[] } | undefined {
  for (const node of tree) {
    if (node.code === code)
      return { category: node, ancestors: [] }
    const found = findSouqCategory(node.children ?? [], code)
    if (found)
      return { category: found.category, ancestors: [node, ...found.ancestors] }
  }
  return undefined
}

/** Every location code of the tree. */
export function souqLocationCodes(locations: SouqLocationNode[]): Set<string> {
  const codes = new Set<string>()
  const walk = (nodes: SouqLocationNode[]) => nodes.forEach((node) => {
    codes.add(node.code)
    walk(node.children ?? [])
  })
  walk(locations)
  return codes
}

export function findSouqMarket(taxonomy: SouqTaxonomy | null | undefined, code: string) {
  return taxonomy?.markets.find(market => market.code === code)
}
