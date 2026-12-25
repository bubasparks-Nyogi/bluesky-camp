import { NextRequest, NextResponse } from 'next/server'
import { verifyNyogiToken } from '@/lib/nyogi/auth'
import { parseMenuProposals } from '@/lib/ai/parseMenuProposals'
import { insertPendingProposals } from '@/lib/nyogi/menuProposalsStore'
import {
  fetchMenuProposalIngredients,
  toPromptIngredients,
} from '@/lib/items/menuProposalData'

// にょぎ専用API: 在庫食材の取得と、料理提案の投入（承認待ちとして保存）。
// 認証は環境変数 NYOGI_API_TOKEN との Bearer トークン照合。
// 仕様の正本は CLAUDE.md「にょぎ専用API」。

function authorize(req: NextRequest): NextResponse | null {
  const result = verifyNyogiToken(req.headers.get('authorization'))
  if (result === 'not_configured')
    return NextResponse.json(
      { error: 'NYOGI_API_TOKEN が未設定です。Vercelの環境変数に設定してください' },
      { status: 503 },
    )
  if (result !== 'ok')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return null
}

// 在庫のある食材と既存料理名を返す
export async function GET(req: NextRequest) {
  const denied = authorize(req)
  if (denied) return denied

  const fetched = await fetchMenuProposalIngredients()
  if ('error' in fetched) return NextResponse.json({ error: fetched.error }, { status: 500 })
  const { ingredients, existingDishNames } = fetched.data

  return NextResponse.json({
    ingredients: toPromptIngredients(ingredients),
    existingDishNames,
  })
}

// 提案JSONを受け取り、検証を通った案を承認待ちとして保存する
export async function POST(req: NextRequest) {
  const denied = authorize(req)
  if (denied) return denied

  let body: unknown
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'リクエスト形式が不正です' }, { status: 400 })
  }
  const wrapped = Array.isArray(body) ? { proposals: body } : body
  const submittedCount =
    Array.isArray((wrapped as { proposals?: unknown })?.proposals)
      ? ((wrapped as { proposals: unknown[] }).proposals.length)
      : 0
  if (submittedCount === 0)
    return NextResponse.json(
      { error: 'proposals 配列に提案を入れてください' },
      { status: 400 },
    )

  const fetched = await fetchMenuProposalIngredients()
  if ('error' in fetched) return NextResponse.json({ error: fetched.error }, { status: 500 })
  const { allIngredients } = fetched.data

  const proposals = parseMenuProposals(
    wrapped,
    new Set(allIngredients.map(it => it.id)),
  )
  if (proposals.length === 0)
    return NextResponse.json(
      { error: '有効な提案がありません。形式が違うか、存在しない食材IDが含まれています' },
      { status: 400 },
    )

  const result = await insertPendingProposals(proposals)
  if ('error' in result) {
    if (result.tableMissing)
      return NextResponse.json(
        { error: 'menu_proposals テーブルがありません。マイグレーション033を適用してください' },
        { status: 503 },
      )
    return NextResponse.json({ error: result.error }, { status: 500 })
  }

  return NextResponse.json(
    { saved: result.saved, droppedCount: submittedCount - proposals.length },
    { status: 201 },
  )
}
