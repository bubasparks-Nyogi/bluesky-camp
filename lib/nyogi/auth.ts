// にょぎ専用APIのトークン認証。
// 環境変数 NYOGI_API_TOKEN と Authorization: Bearer <token> を照合する。

import { createHash, timingSafeEqual } from 'crypto'

export type NyogiAuthResult = 'ok' | 'unauthorized' | 'not_configured'

/**
 * Bearer トークンを検証する。
 * - NYOGI_API_TOKEN 未設定: 'not_configured'（呼び出し側で 503）
 * - ヘッダーなし・形式不正・不一致: 'unauthorized'（401）
 * 比較は両者を SHA-256 でハッシュ化してから定数時間比較する
 * （長さの違いによる早期終了で情報を漏らさないため）。
 */
export function verifyNyogiToken(
  authorizationHeader: string | null,
  expectedToken: string | undefined = process.env.NYOGI_API_TOKEN,
): NyogiAuthResult {
  if (!expectedToken) return 'not_configured'
  if (!authorizationHeader) return 'unauthorized'

  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i)
  if (!match) return 'unauthorized'

  const provided = createHash('sha256').update(match[1].trim()).digest()
  const expected = createHash('sha256').update(expectedToken).digest()
  return timingSafeEqual(provided, expected) ? 'ok' : 'unauthorized'
}
