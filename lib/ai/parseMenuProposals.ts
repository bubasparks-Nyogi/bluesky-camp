// AIのメニュー提案応答を zod で検証し、存在しない食材IDを含む案を弾く。

import { z } from 'zod'

export const menuProposalSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).default(''),
  suggestedPrice: z.number().int().min(0).max(100000),
  ingredients: z.array(z.object({
    itemId: z.string().min(1),
    quantity: z.number().positive().max(10000),
  })).min(1).max(20),
})

export type MenuProposal = z.infer<typeof menuProposalSchema>

const responseSchema = z.object({
  proposals: z.array(z.unknown()).max(10).default([]),
})

/**
 * AI応答（tool_use の input）を検証して提案一覧を返す。
 * - 形式が不正な案は捨てる
 * - 存在しない食材IDを含む案は捨てる
 * - 同じ食材が重複する案は数量を合算する
 * - 最大5件まで
 */
export function parseMenuProposals(
  response: unknown,
  validIngredientIds: Set<string>,
): MenuProposal[] {
  const parsed = responseSchema.safeParse(response)
  if (!parsed.success) return []

  const out: MenuProposal[] = []
  for (const raw of parsed.data.proposals) {
    const p = menuProposalSchema.safeParse(raw)
    if (!p.success) continue
    if (p.data.ingredients.some(i => !validIngredientIds.has(i.itemId))) continue

    const merged = new Map<string, number>()
    for (const i of p.data.ingredients)
      merged.set(i.itemId, (merged.get(i.itemId) ?? 0) + i.quantity)
    out.push({
      ...p.data,
      ingredients: Array.from(merged.entries()).map(([itemId, quantity]) => ({ itemId, quantity })),
    })
    if (out.length >= 5) break
  }
  return out
}
