/**
 * 紹介コンテンツの動画 URL として許可するもの。
 * CSP（next.config.mjs の frame-src / media-src）で表示できるのは YouTube と自前の Supabase Storage のみ。
 * それ以外を登録しても公開ページで表示されないため、登録時点で弾く。
 */
const YOUTUBE_RE = /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{11}/
const SUPABASE_PREFIX = 'https://frdiafkdjeaslhwlvfxa.supabase.co/storage/'

export function isAllowedVideoUrl(url: string): boolean {
  const u = url.trim()
  return YOUTUBE_RE.test(u) || u.startsWith(SUPABASE_PREFIX)
}

export const VIDEO_URL_ERROR = '動画 URL は YouTube（youtube.com / youtu.be）のみ対応しています'
