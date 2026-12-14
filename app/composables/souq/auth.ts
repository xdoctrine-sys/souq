/*
 * SUQ sign-in and sign-up forms (ben, 2026-12-14).
 *
 * The SUQ server answers `GET /api/v1/souq/auth` with `{ enabled, sign_up }`.
 * When it is enabled, every "sign in" entry of the app opens the SUQ form
 * (SouqAuthDialog) instead of the Mastodon sign-in page. The SUQ server checks
 * the password with its identity server and answers an access token, which is
 * then stored exactly like the one of the OAuth flow (/signin/callback).
 */

export type SouqAuthMode = 'sign_in' | 'sign_up'

export interface SouqAuthConfig {
  enabled: boolean
  sign_up: boolean
}

/** A refusal of the SUQ server: a stable `error` code and per-field `details` codes. */
export class SouqAuthError extends Error {
  constructor(public error: string, public details: Record<string, string[]> = {}) {
    super(error)
  }
}

interface SouqAuthToken {
  access_token: string
  vapid_key?: string
}

export const isSouqAuthDialogOpen = ref(false)
export const souqAuthMode = ref<SouqAuthMode>('sign_in')
export const souqAuthServer = ref('')
export const souqAuthSignUp = ref(true)

const configs = new Map<string, Promise<SouqAuthConfig | null>>()

/** The server's form settings, or null when it has no SUQ forms. Cached per page load. */
export function fetchSouqAuthConfig(server: string): Promise<SouqAuthConfig | null> {
  if (!configs.has(server)) {
    configs.set(server, $fetch<SouqAuthConfig>(`https://${server}/api/v1/souq/auth`)
      .then(config => (config?.enabled ? config : null))
      .catch(() => null))
  }
  return configs.get(server)!
}

/**
 * Opens the SUQ form for this server when it has one. Answers false when it
 * has none, so the caller keeps the usual Mastodon sign-in.
 */
export async function openSouqAuthDialog(server: string, mode: SouqAuthMode = 'sign_in'): Promise<boolean> {
  const config = await fetchSouqAuthConfig(server)
  if (!config)
    return false

  souqAuthServer.value = server
  souqAuthSignUp.value = config.sign_up
  souqAuthMode.value = config.sign_up ? mode : 'sign_in'
  isSouqAuthDialogOpen.value = true
  return true
}

/** Signs in or up, then stores the session like the OAuth callback does. Throws a SouqAuthError. */
export async function submitSouqAuth(mode: SouqAuthMode, body: Record<string, string>): Promise<void> {
  const server = souqAuthServer.value
  let token: SouqAuthToken
  try {
    token = await $fetch<SouqAuthToken>(`https://${server}/api/v1/souq/auth/${mode}`, { method: 'POST', body })
  }
  catch (err: any) {
    const data = err?.data
    throw (data && typeof data.error === 'string')
      ? new SouqAuthError(data.error, data.details ?? {})
      : new SouqAuthError(err?.statusCode === 429 ? 'too_many_attempts' : 'unavailable')
  }

  const query = new URLSearchParams({ server, token: token.access_token })
  if (token.vapid_key)
    query.set('vapid_key', token.vapid_key)
  location.href = `/signin/callback?${query.toString()}`
}
