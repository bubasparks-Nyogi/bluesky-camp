import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { proposeMenu, MenuProposalUnavailableError } from '@/lib/ai/proposeMenu'
import {
  fetchMenuProposalIngredients,
  toPromptIngredients,
  enrichMenuProposals,
} from '@/lib/items/menuProposalData'

// 在庫のある食材からサイト側AI（Anthropic API、利用料あり）に料理案を提案させる
// （登録はしない。表示のみ）。利用料なしのにょぎ経由は inventory / paste を使う。
export async function POST() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const fetched = await fetchMenuProposalIngredients()
  if ('error' in fetched) return NextResponse.json({ error: fetched.error }, { status: 500 })
  const { ingredients, existingDishNames } = fetched.data
  if (ingredients.length === 0)
    return NextResponse.json({ error: '在庫のある食材がありません。先に食材を仕入れてください' }, { status: 400 })

  let proposals
  try {
    proposals = await proposeMenu({
      ingredients: toPromptIngredients(ingredients),
      existingDishNames,
    })
  } catch (e) {
    if (e instanceof MenuProposalUnavailableError)
      return NextResponse.json({ error: e.message }, { status: 503 })
    return NextResponse.json({ error: 'AIメニュー提案に失敗しました' }, { status: 500 })
  }

  return NextResponse.json({ proposals: enrichMenuProposals(proposals, ingredients) })
}
