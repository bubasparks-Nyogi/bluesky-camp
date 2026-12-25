import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { parseMenuProposals } from '@/lib/ai/parseMenuProposals'
import {
  listPendingProposals,
  decideProposal,
} from '@/lib/nyogi/menuProposalsStore'
import {
  fetchMenuProposalIngredients,
  enrichMenuProposals,
} from '@/lib/items/menuProposalData'

// にょぎから投入された承認待ち提案の一覧と却下。
// 承認（料理＋レシピ登録）は既存の approve API を使い、proposalId を渡すと状態も更新される。
// マイグレーション033未適用でも画面が落ちないよう、テーブル無しは空一覧で返す。

export async function GET() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const listed = await listPendingProposals()
  if ('error' in listed) return NextResponse.json({ error: listed.error }, { status: 500 })
  if (listed.tableMissing || listed.proposals.length === 0)
    return NextResponse.json({ proposals: [], tableMissing: listed.tableMissing })

  const fetched = await fetchMenuProposalIngredients()
  if ('error' in fetched) return NextResponse.json({ error: fetched.error }, { status: 500 })
  const { allIngredients } = fetched.data
  const validIds = new Set(allIngredients.map(it => it.id))

  // 保存済み提案も表示前に再検証する（食材が削除されていたら表示しない）
  const proposals = listed.proposals.flatMap(stored => {
    const [valid] = parseMenuProposals({ proposals: [stored.proposal] }, validIds)
    if (!valid) return []
    const [enriched] = enrichMenuProposals([valid], allIngredients)
    return [{ ...enriched, proposalId: stored.id, createdAt: stored.created_at }]
  })

  return NextResponse.json({ proposals, tableMissing: false })
}

// 却下: { id: string }
export async function PATCH(req: NextRequest) {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: unknown
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'リクエスト形式が不正です' }, { status: 400 })
  }
  const id = (body as { id?: unknown })?.id
  if (typeof id !== 'string' || !id)
    return NextResponse.json({ error: 'id が必要です' }, { status: 400 })

  const result = await decideProposal(id, 'rejected')
  if (!result.ok)
    return NextResponse.json({ error: result.error ?? '却下に失敗しました' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
