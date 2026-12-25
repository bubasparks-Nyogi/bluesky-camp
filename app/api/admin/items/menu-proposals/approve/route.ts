import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { menuProposalSchema } from '@/lib/ai/parseMenuProposals'
import { computeDishCost } from '@/lib/items/cost'
import { decideProposal } from '@/lib/nyogi/menuProposalsStore'

// AIメニュー提案を承認して、料理品目＋レシピとして登録する。
// 承認＝メニュー掲載の意図とみなし、on_menu_display=true で登録する
// （掲載したくない場合は商品・メニュー画面のチェックで外せる）。
export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: unknown
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'リクエスト形式が不正です' }, { status: 400 })
  }
  const parsed = menuProposalSchema.safeParse(body)
  if (!parsed.success)
    return NextResponse.json({ error: '提案の形式が不正です' }, { status: 400 })
  const proposal = parsed.data
  // 承認待ち提案（menu_proposals）からの承認なら、登録後に状態も更新する
  const proposalId = (body as { proposalId?: unknown })?.proposalId

  // 食材IDが実在し、有効な食材であることを確認する
  const ingredientIds = Array.from(new Set(proposal.ingredients.map(i => i.itemId)))
  const { data: ingredientItems, error: ingErr } = await supabaseAdmin
    .from('items').select('id, category, cost_price, is_active').in('id', ingredientIds)
  if (ingErr) return NextResponse.json({ error: ingErr.message }, { status: 500 })
  const byId = new Map((ingredientItems ?? []).map(it => [it.id, it]))
  for (const id of ingredientIds) {
    const it = byId.get(id)
    if (!it || !it.is_active || it.category !== 'ingredient')
      return NextResponse.json({ error: '提案に含まれる食材が見つかりません' }, { status: 400 })
  }

  // 同名の料理が既にあれば二重登録を防ぐ
  const { data: existing } = await supabaseAdmin
    .from('items').select('id').eq('category', 'dish').eq('name', proposal.name).maybeSingle()
  if (existing)
    return NextResponse.json({ error: `「${proposal.name}」は既に登録されています` }, { status: 409 })

  const { cost } = computeDishCost(
    proposal.ingredients.map(i => ({
      costPrice: byId.get(i.itemId)?.cost_price ?? null,
      quantity: i.quantity,
    })),
  )

  const { data: dish, error: dishErr } = await supabaseAdmin.from('items').insert({
    name: proposal.name,
    category: 'dish',
    unit: '食',
    sale_price: proposal.suggestedPrice,
    cost_price: cost,
    is_sellable: true,
    track_inventory: false,
    tax_rate: 0.10,
    display_status: 'available',
    on_menu_display: true,
    sort_order: 0,
  }).select().single()
  if (dishErr || !dish)
    return NextResponse.json({ error: dishErr?.message ?? '料理の登録に失敗しました' }, { status: 500 })

  const componentRows = proposal.ingredients.map(i => ({
    parent_item_id: dish.id,
    component_item_id: i.itemId,
    quantity: i.quantity,
  }))
  const { error: compErr } = await supabaseAdmin.from('item_components').insert(componentRows)
  if (compErr) {
    // レシピ登録に失敗したら料理品目も取り消す
    await supabaseAdmin.from('items').delete().eq('id', dish.id)
    return NextResponse.json({ error: `レシピ登録に失敗しました: ${compErr.message}` }, { status: 500 })
  }

  if (typeof proposalId === 'string' && proposalId) {
    // 状態更新に失敗しても登録自体は成功扱い（承認待ち一覧に残るだけ。却下で消せる）
    const decided = await decideProposal(proposalId, 'approved', dish.id)
    if (!decided.ok)
      console.warn('[menu-proposals/approve] status update failed:', decided.error)
  }

  return NextResponse.json({ item: dish }, { status: 201 })
}
