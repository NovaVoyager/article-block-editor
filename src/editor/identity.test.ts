import { afterEach, describe, expect, it, vi } from 'vitest'
import { createActionId, newIdentity } from './identity'

afterEach(() => vi.unstubAllGlobals())

describe('editor IDs', () => {
  it('prefers the native UUID method and preserves short action IDs', () => {
    const uuid = '1a2b3c4d-1234-4567-8055-0123456789ab'
    vi.stubGlobal('crypto', { randomUUID: () => uuid })
    expect(newIdentity('story')).toBe('story-' + uuid)
    expect(createActionId()).toBe('action-1a2b3c4d')
  })

  it('formats random bytes as UUID v4 when HTTP only exposes getRandomValues', () => {
    vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => bytes.fill(0xff) })
    expect(newIdentity('option')).toBe('option-ffffffff-ffff-4fff-bfff-ffffffffffff')
    expect(createActionId()).toBe('action-ffffffff')
  })

  it('keeps document IDs usable in embedded views without Web Crypto', () => {
    vi.stubGlobal('crypto', undefined)
    expect(newIdentity('paragraph')).toMatch(/^paragraph-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
    expect(createActionId()).toMatch(/^action-[a-f0-9]{8}$/)
  })
})
