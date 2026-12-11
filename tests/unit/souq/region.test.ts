import { describe, expect, it } from 'vitest'
import {
  detectSouqCountry,
  normalizeSouqCountry,
  souqCountryForServer,
  souqCountryFromHeaders,
  souqCountryFromLanguages,
  souqServerForCountry,
} from '../../../shared/souq-servers'

const PROD = 'souq-web-production-e8ba.up.railway.app'

describe('souq servers per country', () => {
  it('maps Qatar to the deployment default server', () => {
    expect(souqServerForCountry('QA', PROD)).toBe(PROD)
    expect(souqServerForCountry('qa', PROD)).toBe(PROD)
    expect(souqServerForCountry('FR', PROD)).toBeNull()
    expect(souqServerForCountry(null, PROD)).toBeNull()
  })

  it('finds the country of a known server', () => {
    expect(souqCountryForServer(PROD, PROD)).toBe('QA')
    expect(souqCountryForServer(PROD.toUpperCase(), PROD)).toBe('QA')
    expect(souqCountryForServer('mastodon.social', PROD)).toBeNull()
  })

  it('normalises country codes', () => {
    expect(normalizeSouqCountry(' qa ')).toBe('QA')
    expect(normalizeSouqCountry('XX')).toBeNull()
    expect(normalizeSouqCountry('T1')).toBeNull()
    expect(normalizeSouqCountry('QAT')).toBeNull()
  })

  it('reads the first valid edge header', () => {
    const headers: Record<string, string> = { 'cf-ipcountry': 'XX', 'x-vercel-ip-country': 'qa' }
    expect(souqCountryFromHeaders(name => headers[name])).toBe('QA')
    expect(souqCountryFromHeaders(() => undefined)).toBeNull()
  })

  it('reads the region of the browser languages', () => {
    expect(souqCountryFromLanguages(['ar', 'ar-QA'])).toBe('QA')
    expect(souqCountryFromLanguages(['zh-Hant-TW'])).toBe('TW')
    expect(souqCountryFromLanguages(['en'])).toBeNull()
  })

  it('detects header, then time zone, then language', () => {
    expect(detectSouqCountry({ headerCountry: 'FR', timeZone: 'Asia/Qatar', languages: ['ar-QA'] }))
      .toEqual({ country: 'FR', source: 'header' })
    expect(detectSouqCountry({ headerCountry: null, timeZone: 'Asia/Qatar', languages: ['fr-FR'] }))
      .toEqual({ country: 'QA', source: 'timezone' })
    expect(detectSouqCountry({ timeZone: 'Europe/Paris', languages: ['fr-FR'] }))
      .toEqual({ country: 'FR', source: 'language' })
    expect(detectSouqCountry({ timeZone: 'Europe/Paris', languages: ['fr'] })).toBeNull()
  })
})
