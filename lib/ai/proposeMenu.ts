// 在庫食材から料理案をAIに提案させる。売上案抽出（extractSaleDrafts）と同じ
// モデル・APIキー・tool_use パターンを踏襲する。

import Anthropic from '@anthropic-ai/sdk'
import { buildMenuPrompt, type PromptIngredient } from './buildMenuPrompt'
import { parseMenuProposals, type MenuProposal } from './parseMenuProposals'

const MODEL = 'claude-haiku-4-5-20251001'
const TIMEOUT_MS = 30000

const TOOL = {
  name: 'propose_menu',
  description: 'キャンプ場向け料理案を構造化して返す',
  input_schema: {
    type: 'object' as const,
    required: ['proposals'],
    properties: {
      proposals: {
        type: 'array' as const,
        items: {
          type: 'object' as const,
          required: ['name', 'description', 'suggestedPrice', 'ingredients'],
          properties: {
            name:           { type: 'string' as const },
            description:    { type: 'string' as const },
            suggestedPrice: { type: 'integer' as const },
            ingredients: {
              type: 'array' as const,
              items: {
                type: 'object' as const,
                required: ['itemId', 'quantity'],
                properties: {
                  itemId:   { type: 'string' as const },
                  quantity: { type: 'number' as const },
                },
              },
            },
          },
        },
      },
    },
  },
}

export class MenuProposalUnavailableError extends Error {}

/**
 * 料理案を提案する。AIが使えない場合は MenuProposalUnavailableError を投げる
 * （呼び出し側でエラーメッセージとして表示する）。
 */
export async function proposeMenu(input: {
  ingredients: PromptIngredient[]
  existingDishNames: string[]
}): Promise<MenuProposal[]> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey)
    throw new MenuProposalUnavailableError('AIが使えません（ANTHROPIC_API_KEY が未設定です）')

  const { system, user } = buildMenuPrompt(input)
  const validIds = new Set(input.ingredients.map(i => i.id))
  const client = new Anthropic({ apiKey })
  try {
    const result = await Promise.race([
      client.messages.create({
        model: MODEL,
        max_tokens: 2048,
        temperature: 0.7,
        system,
        tools: [TOOL],
        tool_choice: { type: 'tool', name: TOOL.name },
        messages: [{ role: 'user', content: user }],
      }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), TIMEOUT_MS)),
    ])
    const toolUse = result.content.find(c => c.type === 'tool_use')
    if (!toolUse || toolUse.type !== 'tool_use')
      throw new MenuProposalUnavailableError('AIから提案を受け取れませんでした')
    return parseMenuProposals(toolUse.input, validIds)
  } catch (e) {
    if (e instanceof MenuProposalUnavailableError) throw e
    console.warn('[proposeMenu] failed:', e instanceof Error ? e.message : e)
    throw new MenuProposalUnavailableError('AIへの問い合わせに失敗しました。時間をおいて再度お試しください')
  }
}
