import type { ComputedRef, InjectionKey } from 'vue'

export const InjectionKeyDropdownContext: InjectionKey<{
  hide: () => void
}> = Symbol('dropdown-context')

/** SUQ: how the nearest StatusCard lays a status out ('feed' = Rivage post column). */
export type StatusLayout = 'feed' | undefined
export const InjectionKeyStatusLayout: InjectionKey<ComputedRef<StatusLayout>> = Symbol('status-layout')
