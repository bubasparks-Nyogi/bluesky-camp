// AI料理提案（サイトAI／にょぎ経由共通）で使う在庫食材の取得と表示用加工。

import { supabaseAdmin } from '@/lib/supabase'
import { computeDishCost } from './cost'
import type { MenuProposal } from '@/lib/ai/parseMenuProposals'
import type { PromptIngredient } from '@/lib/ai/buildMenuPrompt'

export interface MenuProposalIngredients {
  /** 在庫のある食材（表示・原価計算用に cost_price 等を含む） */
  ingredients: Array<{
    id: string
    name: string
    unit: string
    cost_price: number | null
    track_inventory: boolean
    current_quantity: number | null
  }>
  existingDishNames: string[]
  /** 有効な食材すべて（貼り付け提案の検証用。在庫ゼロでも承認登録は可能） */
  allIngredients: MenuProposalIngredients['ingredients']
}

/** 有効な品目から「在庫のある食材」と既存料理名を取り出す */
export async function fetchMenuProposalIngredients(): Promise<
  { data: MenuProposalIngredients } | { error: string }
> {
  const { data: items, error } = await supabaseAdmin
    .from('items')
    .select('id, name, category, unit, cost_price, track_inventory, current_quantity')
    .eq('is_active', true)
  if (error) return { error: error.message }

  // 在庫のある食材（在庫管理対象は数量>0、対象外は常備とみなして含める）
  const ingredients = (items ?? []).filter(it =>
    it.category === 'ingredient' &&
    (!it.track_inventory || Number(it.current_quantity ?? 0) > 0),
  )
  const existingDishNames = (items ?? [])
    .filter(it => it.category === 'dish')
    .map(it => it.name as string)
  const allIngredients = (items ?? []).filter(it => it.category === 'ingredient')
  return { data: { ingredients, existingDishNames, allIngredients } }
}

/** プロンプト／にょぎ依頼テキスト用の形に変換する */
export function toPromptIngredients(
  ingredients: MenuProposalIngredients['ingredients'],
): PromptIngredient[] {
  return ingredients.map(it => ({
    id: it.id,
    name: it.name,
    unit: it.unit,
    quantity: it.track_inventory ? Number(it.current_quantity ?? 0) : null,
    costPrice: it.cost_price,
  }))
}

/** 表示用に食材名・単位・原価目安を付ける（原価は既存の computeDishCost） */
export function enrichMenuProposals(
  proposals: MenuProposal[],
  ingredients: MenuProposalIngredients['ingredients'],
) {
  const byId = new Map(ingredients.map(it => [it.id, it]))
  return proposals.map(p => {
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
}
