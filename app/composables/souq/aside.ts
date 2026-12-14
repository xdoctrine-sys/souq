/** How often the Rivage right column cards fetch their list again. */
export const SOUQ_ASIDE_REFRESH_MS = 5 * 60 * 1000

/**
 * SUQ: keeps a right column card fresh, as ben asked (2026-12-12): loads it once
 * mounted, again every few minutes, and when the tab comes back into view.
 */
export function useSouqAsideRefresh(load: () => unknown) {
  onMounted(load)
  useIntervalFn(load, SOUQ_ASIDE_REFRESH_MS)
  const visibility = useDocumentVisibility()
  watch(visibility, v => v === 'visible' && load())
}
