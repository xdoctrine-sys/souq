import type { SouqDetectedCountry } from '#shared/souq-servers'
import { detectSouqCountry, souqCountryForServer, souqServerForCountry } from '#shared/souq-servers'

const detected = ref<SouqDetectedCountry | null>(null)
let detection: Promise<void> | undefined

function browserTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null
  }
  catch {
    return null
  }
}

/** Runs the detection once per page load, in the browser only. */
export function detectSouqRegion(): Promise<void> {
  if (import.meta.server)
    return Promise.resolve()
  detection ??= (async () => {
    const headerCountry = await $fetch<{ country: string | null }>('/api/souq/region')
      .then(r => r.country)
      .catch(() => null)
    detected.value = detectSouqCountry({
      headerCountry,
      timeZone: browserTimeZone(),
      languages: navigator.languages?.length ? navigator.languages : [navigator.language],
    })
  })()
  return detection
}

/** Localised country name (e.g. "Qatar", "قطر"), or null if unknown. */
export function souqCountryName(country: string | null | undefined, locale: string): string | null {
  if (!country)
    return null
  try {
    return new Intl.DisplayNames([locale, 'en'], { type: 'region' }).of(country) ?? null
  }
  catch {
    return null
  }
}

/**
 * Name to show for a server: the country of a known SUQ server ("Qatar"),
 * otherwise the domain itself.
 */
export function souqServerLabel(domain: string, defaultServer: string, locale: string): string {
  return souqCountryName(souqCountryForServer(domain, defaultServer), locale) ?? domain
}

export function useSouqRegion() {
  const { locale } = useI18n()
  const defaultServer = useRuntimeConfig().public.defaultServer as string
  // Domain of the last suggestion the user answered (accepted or dismissed).
  const answered = useLocalStorage<string>('suq-server', '')

  const serverLabel = computed(() => souqServerLabel(currentServer.value, defaultServer, locale.value))

  const suggestedServer = computed(() => souqServerForCountry(detected.value?.country, defaultServer))
  const suggestedCountryName = computed(() => souqCountryName(detected.value?.country, locale.value))
  const showSuggestion = computed(() =>
    !currentUser.value
    && !!suggestedServer.value
    && suggestedServer.value.toLowerCase() !== currentServer.value.toLowerCase()
    && answered.value !== suggestedServer.value,
  )

  function acceptSuggestion() {
    const server = suggestedServer.value
    if (!server)
      return
    answered.value = server
    window.location.assign(`/${server}/public/local`)
  }

  function dismissSuggestion() {
    if (suggestedServer.value)
      answered.value = suggestedServer.value
  }

  onMounted(() => detectSouqRegion())

  return { detected, serverLabel, suggestedServer, suggestedCountryName, showSuggestion, acceptSuggestion, dismissSuggestion }
}
