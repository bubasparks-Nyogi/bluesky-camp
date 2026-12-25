import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { buildNyogiRequestText } from '@/lib/ai/menuProposalExchange'
import {
  fetchMenuProposalIngredients,
  toPromptIngredients,
} from '@/lib/items/menuProposalData'

// にょぎ経由のAI料理提案: 在庫食材をにょぎへ渡す依頼テキストを返す（AI呼び出しなし）
export async function GET() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const fetched = await fetchMenuProposalIngredients()
  if ('error' in fetched) return NextResponse.json({ error: fetched.error }, { status: 500 })
  const { ingredients, existingDishNames } = fetched.data
  if (ingredients.length === 0)
    return NextResponse.json({ error: '在庫のある食材がありません。先に食材を仕入れてください' }, { status: 400 })

  const requestText = buildNyogiRequestText({
    ingredients: toPromptIngredients(ingredients),
    existingDishNames,
  })
  return NextResponse.json({ requestText, ingredientCount: ingredients.length })
}
