import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { parsePastedMenuProposals } from '@/lib/ai/menuProposalExchange'
import {
  fetchMenuProposalIngredients,
  enrichMenuProposals,
} from '@/lib/items/menuProposalData'

// にょぎ経由のAI料理提案: 貼り付けられた提案JSONを検証して表示用に返す
// （登録はしない。承認は既存の approve API）。AI呼び出しなし。
export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: unknown
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'リクエスト形式が不正です' }, { status: 400 })
  }
  const text = (body as { text?: unknown })?.text
  if (typeof text !== 'string' || !text.trim())
    return NextResponse.json({ error: 'にょぎの返答を貼り付けてください' }, { status: 400 })
  if (text.length > 100000)
    return NextResponse.json({ error: '貼り付けたテキストが長すぎます' }, { status: 400 })

  const fetched = await fetchMenuProposalIngredients()
  if ('error' in fetched) return NextResponse.json({ error: fetched.error }, { status: 500 })
  // 検証は有効な食材すべてに対して行う（コピー後に在庫が切れても案を捨てない）
  const { allIngredients } = fetched.data

  const result = parsePastedMenuProposals(text, new Set(allIngredients.map(it => it.id)))
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  return NextResponse.json({ proposals: enrichMenuProposals(result.proposals, allIngredients) })
}
