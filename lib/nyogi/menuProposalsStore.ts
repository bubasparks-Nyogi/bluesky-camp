// 承認待ち提案（menu_proposals テーブル）の保存・取得。
// マイグレーション033未適用の環境ではテーブルが無いため、
// その場合のエラーは呼び出し側で「空表示／503」に倒せるよう判定関数を用意する。

import { supabaseAdmin } from '@/lib/supabase'
import type { MenuProposal } from '@/lib/ai/parseMenuProposals'

export interface StoredMenuProposal {
  id: string
  proposal: MenuProposal
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
}

/** menu_proposals テーブルが存在しない（033未適用）ことによるエラーか */
export function isMissingMenuProposalsTableError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false
  // 42P01: PostgreSQL undefined_table / PGRST205: PostgREST のスキーマキャッシュに無い
  if (error.code === '42P01' || error.code === 'PGRST205') return true
  const message = error.message ?? ''
  return message.includes('menu_proposals') &&
    (message.includes('does not exist') || message.includes('Could not find'))
}

/** 提案を承認待ちとして保存する */
export async function insertPendingProposals(proposals: MenuProposal[]): Promise<
  { saved: Array<{ id: string; name: string }> } | { error: string; tableMissing: boolean }
> {
  const rows = proposals.map(p => ({ proposal: p, name: p.name, source: 'nyogi' }))
  const { data, error } = await supabaseAdmin
    .from('menu_proposals').insert(rows).select('id, name')
  if (error)
    return { error: error.message, tableMissing: isMissingMenuProposalsTableError(error) }
  return { saved: data ?? [] }
}

/** 承認待ち提案の一覧（新しい順）。テーブル未作成なら tableMissing=true で空を返す */
export async function listPendingProposals(): Promise<
  { proposals: StoredMenuProposal[]; tableMissing: boolean } | { error: string }
> {
  const { data, error } = await supabaseAdmin
    .from('menu_proposals')
    .select('id, proposal, status, created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) {
    if (isMissingMenuProposalsTableError(error))
      return { proposals: [], tableMissing: true }
    return { error: error.message }
  }
  return { proposals: (data ?? []) as StoredMenuProposal[], tableMissing: false }
}

/** 提案の状態を更新する（承認・却下）。テーブル未作成等の失敗は呼び出し側で握れるよう結果を返す */
export async function decideProposal(
  id: string,
  status: 'approved' | 'rejected',
  approvedItemId?: string,
): Promise<{ ok: boolean; error?: string; tableMissing?: boolean }> {
  const { error } = await supabaseAdmin
    .from('menu_proposals')
    .update({
      status,
      approved_item_id: approvedItemId ?? null,
      decided_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('status', 'pending')
  if (error)
    return { ok: false, error: error.message, tableMissing: isMissingMenuProposalsTableError(error) }
  return { ok: true }
}
