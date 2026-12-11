import { souqCountryFromHeaders } from '#shared/souq-servers'

/**
 * Country of the visitor, read from the edge/CDN country header when one is
 * present. Returns `{ country: null }` otherwise (the client then falls back
 * to the time zone and the browser language). The IP is never stored.
 */
export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Vary', 'CF-IPCountry, CloudFront-Viewer-Country, X-Vercel-IP-Country, X-Country-Code')
  return { country: souqCountryFromHeaders(name => getRequestHeader(event, name)) }
})
