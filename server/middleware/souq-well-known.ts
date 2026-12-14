/**
 * SUQ: account handles end in `@suq.onl` (Mastodon `LOCAL_DOMAIN`) while the
 * Mastodon server itself runs on another domain (`WEB_DOMAIN`, the deployment's
 * default server). Other servers and apps look accounts up on the handle
 * domain, so send those discovery requests to the Mastodon server, as the
 * Mastodon documentation asks for a split-domain setup.
 */
const WELL_KNOWN_PATHS = ['/.well-known/webfinger', '/.well-known/host-meta', '/.well-known/nodeinfo']

export default defineEventHandler((event) => {
  const url = getRequestURL(event)
  if (!WELL_KNOWN_PATHS.includes(url.pathname))
    return
  const server = useRuntimeConfig(event).public.defaultServer as string
  if (!server || server.toLowerCase() === url.host.toLowerCase())
    return
  return sendRedirect(event, `https://${server}${url.pathname}${url.search}`, 301)
})
