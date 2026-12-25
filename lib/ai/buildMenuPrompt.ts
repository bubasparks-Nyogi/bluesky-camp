// 在庫のある食材から、キャンプ場向け料理メニューをAIに提案させるためのプロンプト生成。

export interface PromptIngredient {
  id: string
  name: string
  unit: string
  /** 在庫数量。在庫管理対象でない場合は null */
  quantity: number | null
  /** 1単位あたりの原価（円）。未設定なら null */
  costPrice: number | null
}

const SYSTEM = `あなたは @blueSky キャンプ場（滋賀県高島市、一日一組限定）のメニュー開発アシスタントです。
在庫のある食材一覧から、キャンプ場のお客様に提供できる料理案を3〜5件提案してください。

ルール:
- 使う食材は必ず食材一覧にある id だけを使うこと。一覧にない食材を invent しないこと。
- 既存の料理と重複する案は出さないこと。
- 分量は食材の単位に合わせ、1人前（1食）あたりの数量で書くこと。
- 在庫数量が少ない食材を大量に使う案は避けること。
- 屋外・焚き火・BBQなどキャンプ場らしい提供方法を意識すること。
- 売値目安は原価（分かる範囲）のおよそ3倍を目安に、100円単位で提案すること。
- 説明文はお客様向けに1〜2文で書くこと。
- 使える食材が少なすぎて提案できない場合は空配列を返すこと。`

export function buildMenuPrompt(input: {
  ingredients: PromptIngredient[]
  existingDishNames: string[]
}): { system: string; user: string } {
  const ingredientsSection = input.ingredients
    .map(i => {
      const qty = i.quantity == null ? '在庫管理なし' : `在庫 ${i.quantity}${i.unit}`
      const cost = i.costPrice == null ? '原価未設定' : `原価 ¥${i.costPrice}/${i.unit}`
      return `- id: ${i.id}, name: ${i.name}, unit: ${i.unit}, ${qty}, ${cost}`
    })
    .join('\n')
  const dishesSection = input.existingDishNames.length > 0
    ? input.existingDishNames.map(n => `- ${n}`).join('\n')
    : '（なし）'
  const user =
    `=== 在庫のある食材 ===\n${ingredientsSection}\n\n` +
    `=== 既存の料理（重複回避） ===\n${dishesSection}`
  return { system: SYSTEM, user }
}
