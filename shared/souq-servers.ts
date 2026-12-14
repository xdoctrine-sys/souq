/**
 * SUQ servers per country (semi-static configuration).
 *
 * Today SUQ runs a single production server, in Qatar, that serves every user.
 * Later, one server per country will be added here and linked together (a
 * federation specific to SUQ). Adding a country = adding one entry below.
 *
 * `domain: null` means "the default server of this deployment"
 * (`runtimeConfig.public.defaultServer`, i.e. the current production server).
 */
export interface SouqServer {
  /** ISO 3166-1 alpha-2 country code, upper case. */
  country: string
  /** Server domain, or null for the deployment's default server. */
  domain: string | null
  /** IANA time zones that belong to this country. */
  timeZones: string[]
  /**
   * Region letter shown before usernames: `q/beny` for Qatar. Each future
   * regional server gets its own letter.
   */
  prefix: string
  /**
   * Domain in the server's account handles (Mastodon `LOCAL_DOMAIN`), when it
   * differs from the API domain: `beny@suq.onl` while the API lives on Railway.
   */
  accountDomain: string | null
}

export const SOUQ_SERVERS: readonly SouqServer[] = [
  { country: 'QA', domain: null, timeZones: ['Asia/Qatar'], prefix: 'q', accountDomain: 'suq.onl' },
]

export type SouqCountrySource = 'header' | 'timezone' | 'language'

export interface SouqDetectedCountry {
  country: string
  source: SouqCountrySource
}

/**
 * Country headers set by common edges/CDNs, in order of preference.
 * Railway does not add one today; these work as soon as a CDN that sets one
 * (Cloudflare, CloudFront, Vercel, Fastly…) is put in front of the app.
 */
export const SOUQ_COUNTRY_HEADERS = [
  'cf-ipcountry',
  'cloudfront-viewer-country',
  'x-vercel-ip-country',
  'x-country-code',
  'x-appengine-country',
] as const

const COUNTRY_CODE_RE = /^[A-Z]{2}$/
const LANGUAGE_TAG_SEPARATOR_RE = /[-_]/

/** Normalises a country code; returns null for unknown / Tor / invalid values. */
export function normalizeSouqCountry(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase()
  if (!code || !COUNTRY_CODE_RE.test(code) || code === 'XX' || code === 'T1')
    return null
  return code
}

export function souqCountryFromHeaders(get: (name: string) => string | null | undefined): string | null {
  for (const name of SOUQ_COUNTRY_HEADERS) {
    const country = normalizeSouqCountry(get(name))
    if (country)
      return country
  }
  return null
}

export function souqCountryFromTimeZone(timeZone: string | null | undefined): string | null {
  if (!timeZone)
    return null
  return SOUQ_SERVERS.find(s => s.timeZones.includes(timeZone))?.country ?? null
}

/** Uses the region part of the browser languages, e.g. `ar-QA` → `QA`. */
export function souqCountryFromLanguages(languages: readonly string[] | null | undefined): string | null {
  for (const language of languages ?? []) {
    const region = language.split(LANGUAGE_TAG_SEPARATOR_RE).slice(1).find(part => COUNTRY_CODE_RE.test(part.toUpperCase()))
    const country = normalizeSouqCountry(region)
    if (country)
      return country
  }
  return null
}

/**
 * Detection order: edge header (from the server), then time zone, then the
 * browser language region. No GPS: the exact position is never requested.
 */
export function detectSouqCountry(input: {
  headerCountry?: string | null
  timeZone?: string | null
  languages?: readonly string[] | null
}): SouqDetectedCountry | null {
  const header = normalizeSouqCountry(input.headerCountry)
  if (header)
    return { country: header, source: 'header' }
  const zone = souqCountryFromTimeZone(input.timeZone)
  if (zone)
    return { country: zone, source: 'timezone' }
  const language = souqCountryFromLanguages(input.languages)
  if (language)
    return { country: language, source: 'language' }
  return null
}

export function resolveSouqServerDomain(server: SouqServer, defaultServer: string): string {
  return server.domain ?? defaultServer
}

/** The SUQ server of a country, if SUQ has one there. */
export function souqServerForCountry(country: string | null | undefined, defaultServer: string): string | null {
  const code = normalizeSouqCountry(country)
  if (!code)
    return null
  const server = SOUQ_SERVERS.find(s => s.country === code)
  return server ? resolveSouqServerDomain(server, defaultServer) : null
}

/** The country a SUQ server belongs to, if the domain is a known SUQ server. */
export function souqCountryForServer(domain: string | null | undefined, defaultServer: string): string | null {
  if (!domain)
    return null
  const target = domain.toLowerCase()
  return SOUQ_SERVERS.find(s => resolveSouqServerDomain(s, defaultServer).toLowerCase() === target)?.country ?? null
}

/**
 * The SUQ server an account handle domain belongs to: either its API domain or
 * its account domain (`LOCAL_DOMAIN`). Null for any other Mastodon server.
 */
export function souqServerForAccountDomain(domain: string | null | undefined, defaultServer: string): SouqServer | null {
  if (!domain)
    return null
  const target = domain.toLowerCase()
  return SOUQ_SERVERS.find(s =>
    resolveSouqServerDomain(s, defaultServer).toLowerCase() === target
    || s.accountDomain?.toLowerCase() === target,
  ) ?? null
}

/** `q/beny`: the region letter of the server, a slash, then the name. */
export function souqRegionHandle(prefix: string, name: string): string {
  return `${prefix}/${name}`
}
