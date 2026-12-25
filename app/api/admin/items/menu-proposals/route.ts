import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { proposeMenu, MenuProposalUnavailableError } from '@/lib/ai/proposeMenu'
import { computeDishCost } from '@/lib/items/cost'

// 在庫のある食材からAIに料理案を提案させる（登録はしない。表示のみ）
export async function POST() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: items, error } = await supabaseAdmin
    .from('items')
    .select('id, name, category, unit, cost_price, track_inventory, current_quantity')
    .eq('is_active', true)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // 在庫のある食材（在庫管理対象は数量>0、対象外は常備とみなして含める）
  const ingredients = (items ?? []).filter(it =>
    it.category === 'ingredient' &&
    (!it.track_inventory || Number(it.current_quantity ?? 0) > 0),
  )
  if (ingredients.length === 0)
    return NextResponse.json({ error: '在庫のある食材がありません。先に食材を仕入れてください' }, { status: 400 })

  const existingDishNames = (items ?? [])
    .filter(it => it.category === 'dish')
    .map(it => it.name as string)

  let proposals
  try {
    proposals = await proposeMenu({
      ingredients: ingredients.map(it => ({
        id: it.id,
        name: it.name,
        unit: it.unit,
        quantity: it.track_inventory ? Number(it.current_quantity ?? 0) : null,
        costPrice: it.cost_price,
      })),
      existingDishNames,
    })
  } catch (e) {
    if (e instanceof MenuProposalUnavailableError)
      return NextResponse.json({ error: e.message }, { status: 503 })
    return NextResponse.json({ error: 'AIメニュー提案に失敗しました' }, { status: 500 })
  }

  // 表示用に食材名・単位・原価目安をサーバ側で付ける（原価は既存の computeDishCost）
  const byId = new Map(ingredients.map(it => [it.id, it]))
  const enriched = proposals.map(p => {
    const { cost, hasMissingCost } = computeDishCost(
      p.ingredients.map(i => ({
        costPrice: byId.get(i.itemId)?.cost_price ?? null,
        quantity: i.quantity,
      })),
    )
    return {
      ...p,
      estimatedCost: cost,
      hasMissingCost,
      ingredients: p.ingredients.map(i => ({
        ...i,
        name: byId.get(i.itemId)?.name ?? '',
        unit: byId.get(i.itemId)?.unit ?? '',
      })),
    }
  })

  return NextResponse.json({ proposals: enriched })
}
