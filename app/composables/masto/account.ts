import type { mastodon } from 'masto'
import { souqRegionHandle, souqServerForAccountDomain } from '#shared/souq-servers'

const EMOJI_REGEX = /:([\w-]+):/g

export function getDisplayName(account: mastodon.v1.Account, options?: { rich?: boolean }) {
  const displayName = account.displayName || account.username || account.acct || ''
  if (options?.rich)
    return displayName
  return displayName.replace(EMOJI_REGEX, '')
}

export function accountToShortHandle(acct: string) {
  return `@${acct.includes('@') ? acct.split('@')[0] : acct}`
}

export function getShortHandle({ acct }: mastodon.v1.Account) {
  if (!acct)
    return ''
  return accountToShortHandle(acct)
}

export function getServerName(account: mastodon.v1.Account) {
  if (account.acct?.includes('@'))
    return account.acct.split('@')[1]
  // We should only lack the server name if we're on the same server as the account
  return currentInstance.value ? getInstanceDomain(currentInstance.value) : ''
}

export function getFullHandle(account: mastodon.v1.Account) {
  const handle = `@${account.acct}`
  if (!currentUser.value || account.acct.includes('@'))
    return handle
  return `${handle}@${getServerName(account)}`
}

export function toShortHandle(fullHandle: string) {
  if (!currentUser.value)
    return fullHandle
  const server = currentUser.value.server
  if (fullHandle.endsWith(`@${server}`))
    return fullHandle.slice(0, -server.length - 1)
  return fullHandle
}

export function extractAccountHandle(account: mastodon.v1.Account) {
  let handle = getFullHandle(account).slice(1)
  const uri = currentInstance.value ? getInstanceDomain(currentInstance.value) : currentServer.value
  if (currentInstance.value && handle.endsWith(`@${uri}`))
    handle = handle.slice(0, -uri.length - 1)

  return handle
}

export function useAccountHandle(account: mastodon.v1.Account, fullServer = true) {
  return computed(() => fullServer
    ? getFullHandle(account)
    : getShortHandle(account),
  )
}

/**
 * SUQ: region letter of the account's server (`q` for Qatar), or null when the
 * account lives on a server that is not a SUQ server.
 */
export function getSouqRegionPrefix(account: mastodon.v1.Account): string | null {
  const defaultServer = useRuntimeConfig().public.defaultServer as string
  const domain = account.acct?.includes('@') ? account.acct.split('@')[1] : (currentServer.value || defaultServer)
  return souqServerForAccountDomain(domain, defaultServer)?.prefix ?? null
}

/**
 * SUQ: handle shown to people. `q/beny` for an account of a SUQ server,
 * the usual full `@user@domain` for any other server.
 */
export function getSouqHandle(account: mastodon.v1.Account): string {
  const prefix = getSouqRegionPrefix(account)
  if (prefix && account.username)
    return souqRegionHandle(prefix, account.username)
  return getFullHandle(account)
}

const MASTODON_DEFAULT_AVATAR = '/avatars/original/missing.png'
const MASTODON_DEFAULT_HEADER = '/headers/original/missing.png'

/**
 * SUQ: Mastodon gives accounts without a photo a fixed default image URL that
 * browsers keep in cache for weeks. Show SUQ's own default images instead.
 */
export function souqAvatarUrl(url: string | null | undefined): string {
  if (!url || url.endsWith(MASTODON_DEFAULT_AVATAR))
    return '/suq-default-avatar.png'
  return url
}

export function souqHeaderUrl(url: string | null | undefined): string {
  if (!url || url.endsWith(MASTODON_DEFAULT_HEADER))
    return '/suq-banner-default.png'
  return url
}
