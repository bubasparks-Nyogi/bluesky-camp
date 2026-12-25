// にょぎ経由のAI料理提案で使うテキストの生成と、貼り付けられた提案JSONの読み取り。
// サイト側でAnthropic APIを呼ばないため、利用料がかからない経路。
// 形式の正本は CLAUDE.md「にょぎ経由のAI料理提案」。

import { parseMenuProposals, type MenuProposal } from './parseMenuProposals'
import type { PromptIngredient } from './buildMenuPrompt'

/** にょぎへ渡す依頼テキスト（指示＋在庫JSON）を作る */
export function buildNyogiRequestText(input: {
  ingredients: PromptIngredient[]
  existingDishNames: string[]
}): string {
  const payload = {
    ingredients: input.ingredients.map(i => ({
      id: i.id,
      name: i.name,
      unit: i.unit,
      quantity: i.quantity,
      costPrice: i.costPrice,
    })),
    existingDishNames: input.existingDishNames,
  }
  return [
    '@blueSkyキャンプ場の料理メニューを提案してください。',
    '下のJSONにある在庫食材だけを使い、既存の料理と重複しない案を3〜5件出してください。',
    '分量は食材の単位に合わせた1人前（1食）あたり。在庫が少ない食材を大量に使う案は避けてください。',
    '売値目安は原価（分かる範囲）のおよそ3倍を目安に100円単位、説明文はお客様向けに1〜2文で。',
    '',
    '返答は次の形式のJSONだけにしてください（説明文やコードフェンスは付けない）:',
    '{"proposals":[{"name":"料理名","description":"説明文","suggestedPrice":1200,"ingredients":[{"itemId":"食材のid","quantity":1}]}]}',
    '',
    JSON.stringify(payload, null, 2),
  ].join('\n')
}

export type PastedProposalsResult =
  | { ok: true; proposals: MenuProposal[] }
  | { ok: false; error: string }

/**
 * にょぎの返答テキストから提案JSONを取り出して検証する。
 * - コードフェンス（```json ... ```）や前後の説明文があっても読み取る
 * - { proposals: [...] } 形式と、提案の配列そのものの両方を受け付ける
 * - 形式不正な案・存在しない食材IDを含む案は parseMenuProposals で弾く
 */
export function parsePastedMenuProposals(
  text: string,
  validIngredientIds: Set<string>,
): PastedProposalsResult {
  const jsonText = extractJsonText(text)
  if (!jsonText)
    return { ok: false, error: 'JSONが見つかりません。にょぎの返答をそのまま貼り付けてください' }

  let data: unknown
  try {
    data = JSON.parse(jsonText)
  } catch {
    return { ok: false, error: 'JSONの形式が正しくありません。にょぎの返答をそのまま貼り付けてください' }
  }

  const wrapped = Array.isArray(data) ? { proposals: data } : data
  const proposals = parseMenuProposals(wrapped, validIngredientIds)
  if (proposals.length === 0)
    return {
      ok: false,
      error: '有効な提案がありませんでした。形式が違うか、存在しない食材IDが含まれています',
    }
  return { ok: true, proposals }
}

/** テキスト中のJSON部分（最初の { または [ から対応する閉じ括弧まで）を取り出す */
function extractJsonText(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return null

  // コードフェンスがあれば中身を優先する
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = fence ? fence[1].trim() : trimmed

  const start = candidate.search(/[{[]/)
  if (start < 0) return null

  // 文字列リテラル内の括弧を数えないよう走査して、対応する閉じ括弧で切る
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '{' || ch === '[') depth++
    else if (ch === '}' || ch === ']') {
      depth--
      if (depth === 0) return candidate.slice(start, i + 1)
    }
  }
  return null
}
