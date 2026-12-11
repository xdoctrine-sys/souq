import type { SouqListingCategory, SouqListingLocation, SouqSchemaAttribute } from '~/types/souq'

/** SOUQ types in the UI are keyed by a display name and a code fallback. */
export interface SouqNamedEntry {
  code?: string | null
  nameEn?: string | null
  nameAr?: string | null
  path?: string[]
}

export function isArabicLocale(locale: string): boolean {
  return locale.toLowerCase().startsWith('ar')
}

/** The display name of a taxonomy entry: interface language first, code as the fallback. */
export function souqDisplayName(entry: SouqNamedEntry | null | undefined, locale: string): string | undefined {
  if (!entry)
    return undefined

  const arabic = isArabicLocale(locale)
  const primary = arabic ? entry.nameAr : entry.nameEn
  const secondary = arabic ? entry.nameEn : entry.nameAr

  return primary || secondary || entry.code || undefined
}

export function souqCategoryLabel(category: SouqListingCategory | null | undefined, locale: string): string | undefined {
  if (!category)
    return undefined

  return souqDisplayName(category, locale) ?? category.path?.at(-1) ?? undefined
}

export function souqLocationLabel(location: SouqListingLocation | null | undefined, locale: string): string | undefined {
  return souqDisplayName(location, locale)
}

/**
 * Formats the decimal `amount` string with the listing currency. `Intl` throws
 * on an unknown currency code, so a plain `amount currency` string is used then.
 */
export function formatSouqAmount(amount: string, currency: string, locale: string): string {
  const value = Number(amount)

  if (!Number.isFinite(value))
    return `${amount} ${currency}`

  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value)
  }
  catch {
    return `${amount} ${currency}`
  }
}

/**
 * Label and value of a listing attribute as the card shows them: the names of
 * the category schema in the interface language (attribute, options), numbers
 * formatted for the locale with their unit, booleans as Yes/No. Without the
 * schema entry, the raw code and value are shown.
 */
export function souqAttributeDisplay(
  entry: { code: string, value: unknown },
  attribute: SouqSchemaAttribute | undefined,
  locale: string,
  yesNo: { yes: string, no: string },
): { label: string, value: string } {
  const raw = entry.value
  if (!attribute)
    return { label: entry.code, value: Array.isArray(raw) ? raw.join(', ') : String(raw ?? '') }

  const label = souqDisplayName(attribute, locale) ?? entry.code
  const optionName = (code: unknown) => {
    const option = attribute.options.find(item => item.code === code)
    return option ? (souqDisplayName(option, locale) ?? String(code)) : String(code)
  }
  const separator = isArabicLocale(locale) ? '، ' : ', '

  let value: string
  switch (attribute.dataType) {
    case 'single_option':
      value = optionName(raw)
      break
    case 'multi_option':
      value = (Array.isArray(raw) ? raw : [raw]).map(optionName).join(separator)
      break
    case 'boolean':
      value = raw === true || raw === 'true' ? yesNo.yes : yesNo.no
      break
    case 'integer':
    case 'decimal': {
      const number = Number(raw)
      value = Number.isFinite(number) ? new Intl.NumberFormat(locale).format(number) : String(raw)
      break
    }
    default:
      value = String(raw ?? '')
  }
  if (attribute.unit)
    value = `${value} ${attribute.unit}`

  return { label, value }
}
