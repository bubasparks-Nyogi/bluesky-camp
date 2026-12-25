import { describe, it, expect } from 'vitest'
import { effectiveDisplayStatus } from '../displayStatus'

describe('effectiveDisplayStatus', () => {
  it('在庫管理対象で在庫ゼロなら自動で売り切れ', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'available', trackInventory: true, currentQuantity: 0,
    })).toBe('sold_out')
  })

  it('在庫がマイナスでも売り切れ', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'available', trackInventory: true, currentQuantity: -2,
    })).toBe('sold_out')
  })

  it('在庫があれば販売中（在庫が戻れば自動で戻る）', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'available', trackInventory: true, currentQuantity: 3,
    })).toBe('available')
  })

  it('在庫管理対象でなければ在庫ゼロでも販売中', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'available', trackInventory: false, currentQuantity: 0,
    })).toBe('available')
  })

  it('手動の準備中は在庫があっても上書きしない', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'coming_soon', trackInventory: true, currentQuantity: 10,
    })).toBe('coming_soon')
  })

  it('手動の準備中は在庫ゼロでも準備中のまま', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'coming_soon', trackInventory: true, currentQuantity: 0,
    })).toBe('coming_soon')
  })

  it('手動の売り切れは在庫があっても売り切れのまま', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'sold_out', trackInventory: true, currentQuantity: 10,
    })).toBe('sold_out')
  })

  it('料理は構成食材が1つ分に足りなければ売り切れ', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'available', trackInventory: false, currentQuantity: 0,
      components: [
        { trackInventory: true, currentQuantity: 5, requiredQuantity: 1 },
        { trackInventory: true, currentQuantity: 0, requiredQuantity: 0.5 },
      ],
    })).toBe('sold_out')
  })

  it('料理は構成食材が足りていれば販売中', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'available', trackInventory: false, currentQuantity: 0,
      components: [
        { trackInventory: true, currentQuantity: 5, requiredQuantity: 1 },
        { trackInventory: true, currentQuantity: 0.5, requiredQuantity: 0.5 },
      ],
    })).toBe('available')
  })

  it('料理の構成食材が在庫管理対象でなければ判定に使わない', () => {
    expect(effectiveDisplayStatus({
      displayStatus: 'available', trackInventory: false, currentQuantity: 0,
      components: [
        { trackInventory: false, currentQuantity: 0, requiredQuantity: 1 },
      ],
    })).toBe('available')
  })
})
