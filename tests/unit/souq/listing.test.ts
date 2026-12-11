import type { SouqListingCategory, SouqListingLocation, SouqSchemaAttribute } from '../../../app/types/souq'
import { describe, expect, it } from 'vitest'
import {
  formatSouqAmount,
  isArabicLocale,
  souqAttributeDisplay,
  souqCategoryLabel,
  souqDisplayName,
  souqLocationLabel,
} from '../../../app/composables/souq/listing'

const category: SouqListingCategory = {
  code: 'cars',
  nameEn: 'Cars',
  nameAr: 'سيارات',
  path: ['vehicles', 'cars'],
}

const location: SouqListingLocation = {
  code: 'doha',
  nameEn: 'Doha',
  nameAr: 'الدوحة',
}

describe('souq listing helpers', () => {
  it('detects arabic locales', () => {
    expect(isArabicLocale('ar')).toBe(true)
    expect(isArabicLocale('ar-EG')).toBe(true)
    expect(isArabicLocale('en')).toBe(false)
    expect(isArabicLocale('en-US')).toBe(false)
  })

  it('picks the name matching the interface language', () => {
    expect(souqDisplayName(category, 'en')).toBe('Cars')
    expect(souqDisplayName(category, 'en-US')).toBe('Cars')
    expect(souqDisplayName(category, 'ar')).toBe('سيارات')
    expect(souqDisplayName(category, 'ar-EG')).toBe('سيارات')
  })

  it('falls back to the other language, then to the code', () => {
    expect(souqDisplayName({ code: 'cars', nameEn: 'Cars', nameAr: null }, 'ar')).toBe('Cars')
    expect(souqDisplayName({ code: 'cars', nameEn: null, nameAr: 'سيارات' }, 'en')).toBe('سيارات')
    expect(souqDisplayName({ code: 'cars', nameEn: '', nameAr: '' }, 'en')).toBe('cars')
    expect(souqDisplayName(null, 'en')).toBeUndefined()
  })

  it('labels a category with a path fallback', () => {
    expect(souqCategoryLabel(category, 'en')).toBe('Cars')
    expect(souqCategoryLabel({ code: 'cars', nameEn: '', nameAr: '', path: ['vehicles', 'cars'] }, 'en')).toBe('cars')
    expect(souqCategoryLabel(null, 'en')).toBeUndefined()
  })

  it('labels a location', () => {
    expect(souqLocationLabel(location, 'en')).toBe('Doha')
    expect(souqLocationLabel(location, 'ar')).toBe('الدوحة')
    expect(souqLocationLabel(null, 'en')).toBeUndefined()
  })

  it('formats a decimal amount with its currency', () => {
    expect(formatSouqAmount('145000.00', 'QAR', 'en-US')).toContain('145,000')
    expect(formatSouqAmount('145000.00', 'QAR', 'en-US')).toContain('QAR')
    expect(formatSouqAmount('145000.00', 'QAR', 'ar-EG')).toContain('١٤٥')
  })

  it('falls back to a plain string on invalid input', () => {
    expect(formatSouqAmount('abc', 'QAR', 'en-US')).toBe('abc QAR')
    // 'QAR1' is not a valid ISO 4217 code: Intl throws and the fallback is used.
    expect(formatSouqAmount('145000.00', 'QAR1', 'en-US')).toBe('145000.00 QAR1')
  })
})

describe('souq listing card attribute labels', () => {
  const yesNo = { yes: 'Yes', no: 'No' }
  function schemaAttribute(overrides: Partial<SouqSchemaAttribute> & Pick<SouqSchemaAttribute, 'code' | 'dataType'>): SouqSchemaAttribute {
    return { nameEn: overrides.code, nameAr: overrides.code, required: false, widget: null, unit: null, min: null, max: null, maxLength: null, defaultValue: null, searchable: true, position: 0, dependsOn: null, condition: null, options: [], ...overrides }
  }
  const option = (code: string, nameEn: string, nameAr: string) => ({ code, nameEn, nameAr, parentOption: null, position: 0 })

  it('falls back to the code and the raw value without a schema entry', () => {
    expect(souqAttributeDisplay({ code: 'mileage_km', value: 42000 }, undefined, 'en-US', yesNo)).toEqual({ label: 'mileage_km', value: '42000' })
    expect(souqAttributeDisplay({ code: 'features', value: ['gps', 'sunroof'] }, undefined, 'en-US', yesNo)).toEqual({ label: 'features', value: 'gps, sunroof' })
  })

  it('uses the schema names, the unit and the locale number format', () => {
    const mileage = schemaAttribute({ code: 'mileage_km', dataType: 'integer', nameEn: 'Mileage', nameAr: 'المسافة المقطوعة', unit: 'km' })
    expect(souqAttributeDisplay({ code: 'mileage_km', value: 42000 }, mileage, 'en-US', yesNo)).toEqual({ label: 'Mileage', value: '42,000 km' })
    expect(souqAttributeDisplay({ code: 'mileage_km', value: 42000 }, mileage, 'ar-EG', yesNo).label).toBe('المسافة المقطوعة')
  })

  it('shows option names, in the interface language', () => {
    const transmission = schemaAttribute({ code: 'transmission', dataType: 'single_option', nameEn: 'Transmission', nameAr: 'ناقل الحركة', options: [option('automatic', 'Automatic', 'أوتوماتيك')] })
    expect(souqAttributeDisplay({ code: 'transmission', value: 'automatic' }, transmission, 'en-US', yesNo)).toEqual({ label: 'Transmission', value: 'Automatic' })
    expect(souqAttributeDisplay({ code: 'transmission', value: 'automatic' }, transmission, 'ar-EG', yesNo)).toEqual({ label: 'ناقل الحركة', value: 'أوتوماتيك' })

    const features = schemaAttribute({ code: 'features', dataType: 'multi_option', nameEn: 'Features', options: [option('gps', 'GPS', 'ملاحة'), option('sunroof', 'Sunroof', 'فتحة سقف')] })
    expect(souqAttributeDisplay({ code: 'features', value: ['gps', 'sunroof', 'gone'] }, features, 'en-US', yesNo).value).toBe('GPS, Sunroof, gone')
  })

  it('shows booleans as yes or no', () => {
    const warranty = schemaAttribute({ code: 'warranty', dataType: 'boolean', nameEn: 'Warranty' })
    expect(souqAttributeDisplay({ code: 'warranty', value: true }, warranty, 'en-US', yesNo).value).toBe('Yes')
    expect(souqAttributeDisplay({ code: 'warranty', value: false }, warranty, 'en-US', yesNo).value).toBe('No')
  })
})
