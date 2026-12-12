/**
 * SOUQ types for the `souq_listing` field a status carries beside its Mastodon
 * payload (SOUQ_CATEGORIES_DESIGN.md section 7.1).
 *
 * masto deserializes every payload key to camelCase with the very same code
 * path for REST responses and for streaming events (`status.update`
 * included), so the wire names (`name_en`, `taxonomy_version`, ...) appear
 * here as `nameEn`, `taxonomyVersion`, and so on.
 */
export interface SouqListingCategory {
  code: string
  nameEn: string
  nameAr: string
  /** Category codes from the root to the leaf (`['vehicles', 'cars']`). */
  path: string[]
}

export type SouqListingPriceMode = 'fixed' | 'negotiable' | 'on_request' | 'free' | 'none'
export type SouqListingPricePeriod = 'once' | 'day' | 'week' | 'month' | 'year'

/**
 * `amount` is the decimal string the API sends (`'145000.00'`); `minor` is the
 * same value in minor units. Format `amount`, never derive it from `minor`.
 */
export interface SouqListingPrice {
  mode: SouqListingPriceMode
  amount: string | null
  minor: number | null
  currency: string | null
  period: SouqListingPricePeriod
}

export interface SouqListingLocation {
  code: string
  nameEn: string
  nameAr: string
}

/**
 * A listing attribute as `{ code, value }`. The value has the JSON type of the
 * attribute: a number, a boolean, a string (decimal, date, text, option code)
 * or a list of option codes. Labels come from the category schema.
 */
export interface SouqListingAttribute {
  code: string
  value: string | number | boolean | string[] | null
}

export type SouqListingState = 'active' | 'reserved' | 'sold' | 'expired' | 'hidden'

export interface SouqListing {
  id: string
  title: string
  category: SouqListingCategory | null
  price: SouqListingPrice
  location: SouqListingLocation | null
  attributes: SouqListingAttribute[]
  state: SouqListingState
  taxonomyVersion: number
  /**
   * Optimistic-locking version to echo back on update/state/renew; a mismatch is a 409.
   * Optional so a client built before the field shipped still type-checks against a
   * server that does not emit it yet during a rolling deploy.
   */
  lockVersion?: number
  /**
   * ISO 8601 expiry instant, or `null` when the listing never expires. Optional for
   * the same rolling-deploy reason as `lockVersion`; treat an absent value as "unknown",
   * not as "never expires".
   */
  expiresAt?: string | null
}

/** A category as `/api/v1/souq/taxonomy` returns it (`children` only in the tree). */
export interface SouqCategoryNode {
  code: string
  nameEn: string
  nameAr: string
  path: string[]
  depth: number
  listable: boolean
  children?: SouqCategoryNode[]
}

export interface SouqMarketCategory extends SouqCategoryNode {
  featured: boolean
  coverUrl: string | null
}

export interface SouqMarket {
  code: string
  nameEn: string
  nameAr: string
  descriptionEn: string | null
  descriptionAr: string | null
  icon: string | null
  coverUrl: string | null
  color: string | null
  position: number
  categories: SouqMarketCategory[]
}

export interface SouqLocationNode {
  code: string
  nameEn: string
  nameAr: string
  kind: string
  children: SouqLocationNode[]
}

/** `GET /api/v1/souq/taxonomy`: everything the browse pages need, in one cached call. */
export interface SouqTaxonomy {
  taxonomyVersion: number
  markets: SouqMarket[]
  categories: SouqCategoryNode[]
  locations: SouqLocationNode[]
}

export type SouqAttributeDataType = 'text' | 'integer' | 'decimal' | 'boolean' | 'date' | 'single_option' | 'multi_option'
export type SouqFilterWidget = 'select' | 'multi_select' | 'range' | 'toggle' | 'none'

export interface SouqAttributeOption {
  code: string
  nameEn: string
  nameAr: string
  /** Option code of the pilot attribute (`depends_on`) this option belongs to. */
  parentOption: string | null
  position: number
}

/** Shown only while the pilot attribute holds one of the `in` option codes. */
export interface SouqAttributeCondition {
  attribute: string
  in: string[]
}

/** One entry of the effective schema of a category (`/categories/:code/schema`). */
export interface SouqSchemaAttribute {
  code: string
  nameEn: string
  nameAr: string
  dataType: SouqAttributeDataType
  required: boolean
  widget: SouqFilterWidget | null
  unit: string | null
  min: number | string | null
  max: number | string | null
  maxLength: number | null
  defaultValue: unknown
  searchable: boolean
  position: number
  dependsOn: string | null
  condition: SouqAttributeCondition | null
  options: SouqAttributeOption[]
}

export interface SouqCategorySchema {
  category: { code: string, nameEn: string, nameAr: string, path: string[] }
  taxonomyVersion: number
  attributes: SouqSchemaAttribute[]
}

/**
 * `mastodon.v1.Status` is re-exported through `masto` by a chain of
 * `export type *` (`entities/index.js` -> `v1/index.js` -> `status.js`).
 * The augmentation must target the module that declares the interface
 * (`masto/mastodon/entities/v1/status.js`); declaring it on the re-exporting
 * `v1/index.js` (as `shared/types/global.d.ts` does) would shadow the names
 * that other augmentations export from that module.
 */
declare module 'masto/mastodon/entities/v1/status.js' {
  interface Status {
    /** SOUQ listing attached to the status; absent when the status is not a listing. */
    souqListing?: SouqListing | null
    /** Present when the status is a story; `expiresAt` is when it leaves the Stories screen. */
    souqStory?: { expiresAt: string } | null
  }
}
