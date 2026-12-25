// 公開メニューでの表示状態（販売中／売り切れ／準備中）の実効判定。
// display_status 自体は書き換えず、表示時に在庫を見て「売り切れ」を導出する。
// これにより在庫が戻れば自動で「販売中」に戻り、手動設定も上書きされない。

import type { DisplayStatus } from './types'

export interface ComponentStock {
  trackInventory: boolean
  currentQuantity: number | null
  /** 料理1つあたりに必要な数量 */
  requiredQuantity: number
}

export interface DisplayStatusInput {
  displayStatus: DisplayStatus
  trackInventory: boolean
  currentQuantity: number | null
  /** 料理（dish）のレシピ構成食材。料理以外・未登録なら undefined / 空 */
  components?: ComponentStock[]
}

/**
 * 実効の表示状態を返す。
 * - 手動で「準備中」「売り切れ」にしている品目はそのまま尊重する
 * - 「販売中」の品目だけ、在庫を見て自動で「売り切れ」に切り替える
 *   - 料理（レシピあり）: 在庫管理対象の構成食材が1つ分に足りなければ売り切れ
 *   - それ以外: 在庫管理対象で在庫が0以下なら売り切れ
 * - 在庫管理対象でない品目は在庫で判定しない
 */
export function effectiveDisplayStatus(input: DisplayStatusInput): DisplayStatus {
  if (input.displayStatus !== 'available') return input.displayStatus

  const components = input.components ?? []
  if (components.length > 0) {
    const lacking = components.some(
      c => c.trackInventory && Number(c.currentQuantity ?? 0) < c.requiredQuantity,
    )
    return lacking ? 'sold_out' : 'available'
  }

  if (input.trackInventory && Number(input.currentQuantity ?? 0) <= 0) return 'sold_out'
  return 'available'
}
