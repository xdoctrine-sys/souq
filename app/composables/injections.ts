import { InjectionKeyDropdownContext, InjectionKeyStatusLayout } from '~/constants/symbols'

export function useDropdownContext() {
  return inject(InjectionKeyDropdownContext, undefined)
}

/** SUQ: true inside a status drawn in the Rivage post column (feed layout). */
export function useStatusFeedLayout() {
  const layout = inject(InjectionKeyStatusLayout, undefined)
  return computed(() => layout?.value === 'feed')
}
