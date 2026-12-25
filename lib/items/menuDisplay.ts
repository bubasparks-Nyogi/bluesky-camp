// 仕入レシート取込時に、商品マスタへ紐付いた品物を
// ホームメニュー掲載（items.on_menu_display=true）へ自動で切り替えるための判定。

export interface MenuDisplayMaster {
  id: string
  onMenuDisplay?: boolean | null
}

/**
 * 紐付いた品目のうち、まだメニュー掲載されていないものの id を返す。
 * - 既に掲載中の品目は対象外（無駄な更新を避ける）
 * - マスタが見つからない id は対象外
 * - 重複した id は1件にまとめる
 * is_active はここでは見ない。掲載条件（is_active=true かつ on_menu_display=true）は
 * 表示側で判定するため、無効化された品目はフラグが立っても掲載されない。
 */
export function selectMenuDisplayTargets(
  linkedItemIds: string[],
  masters: MenuDisplayMaster[],
): string[] {
  const byId = new Map(masters.map(m => [m.id, m]))
  const targets: string[] = []
  for (const id of Array.from(new Set(linkedItemIds))) {
    const master = byId.get(id)
    if (!master) continue
    if (master.onMenuDisplay === true) continue
    targets.push(id)
  }
  return targets
}
