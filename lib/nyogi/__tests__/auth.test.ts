import { describe, it, expect } from 'vitest'
import { verifyNyogiToken } from '../auth'

describe('verifyNyogiToken', () => {
  it('トークン一致で ok', () => {
    expect(verifyNyogiToken('Bearer secret-token', 'secret-token')).toBe('ok')
  })

  it('Bearer の大文字小文字は問わない', () => {
    expect(verifyNyogiToken('bearer secret-token', 'secret-token')).toBe('ok')
  })

  it('トークン不一致は unauthorized', () => {
    expect(verifyNyogiToken('Bearer wrong', 'secret-token')).toBe('unauthorized')
    expect(verifyNyogiToken('Bearer secret-token-extra', 'secret-token')).toBe('unauthorized')
    expect(verifyNyogiToken('Bearer secret', 'secret-token')).toBe('unauthorized')
  })

  it('ヘッダーなし・形式不正は unauthorized', () => {
    expect(verifyNyogiToken(null, 'secret-token')).toBe('unauthorized')
    expect(verifyNyogiToken('', 'secret-token')).toBe('unauthorized')
    expect(verifyNyogiToken('secret-token', 'secret-token')).toBe('unauthorized')
    expect(verifyNyogiToken('Basic secret-token', 'secret-token')).toBe('unauthorized')
  })

  it('環境変数未設定は not_configured', () => {
    expect(verifyNyogiToken('Bearer secret-token', undefined)).toBe('not_configured')
    expect(verifyNyogiToken('Bearer secret-token', '')).toBe('not_configured')
    expect(verifyNyogiToken(null, undefined)).toBe('not_configured')
  })
})
