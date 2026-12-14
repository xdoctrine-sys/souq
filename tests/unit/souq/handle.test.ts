import { describe, expect, it } from 'vitest'
import { souqRegionHandle, souqServerForAccountDomain } from '../../../shared/souq-servers'

const PROD = 'souq-web-production-e8ba.up.railway.app'

describe('souq region handles', () => {
  it('finds the Qatar server by its API domain or its account domain', () => {
    expect(souqServerForAccountDomain(PROD, PROD)?.prefix).toBe('q')
    expect(souqServerForAccountDomain('suq.onl', PROD)?.prefix).toBe('q')
    expect(souqServerForAccountDomain('SUQ.ONL', PROD)?.prefix).toBe('q')
  })

  it('ignores other Mastodon servers', () => {
    expect(souqServerForAccountDomain('mastodon.social', PROD)).toBeNull()
    expect(souqServerForAccountDomain(null, PROD)).toBeNull()
  })

  it('writes the region letter before the name', () => {
    expect(souqRegionHandle('q', 'beny')).toBe('q/beny')
    expect(souqRegionHandle('q', 'أبو خالد')).toBe('q/أبو خالد')
  })
})
