import { describe, it, expect } from 'vitest'
import { buildMenuPrompt } from '../buildMenuPrompt'

describe('buildMenuPrompt', () => {
  const ingredients = [
    { id: 'ing-001', name: '牛肉', unit: 'g', quantity: 2000, costPrice: 5 },
    { id: 'ing-002', name: '塩', unit: 'g', quantity: null, costPrice: null },
  ]

  it('食材の id・名前・在庫・原価を含む', () => {
    const { user } = buildMenuPrompt({ ingredients, existingDishNames: [] })
    expect(user).toContain('ing-001')
    expect(user).toContain('牛肉')
    expect(user).toContain('在庫 2000g')
    expect(user).toContain('原価 ¥5/g')
  })

  it('在庫管理なし・原価未設定を明記する', () => {
    const { user } = buildMenuPrompt({ ingredients, existingDishNames: [] })
    expect(user).toContain('在庫管理なし')
    expect(user).toContain('原価未設定')
  })

  it('既存の料理名を重複回避として含む', () => {
    const { user } = buildMenuPrompt({ ingredients, existingDishNames: ['牛串焼き'] })
    expect(user).toContain('牛串焼き')
  })

  it('既存の料理が無ければ（なし）と書く', () => {
    const { user } = buildMenuPrompt({ ingredients, existingDishNames: [] })
    expect(user).toContain('（なし）')
  })

  it('システム指示に食材IDの制約を含む', () => {
    const { system } = buildMenuPrompt({ ingredients, existingDishNames: [] })
    expect(system).toContain('@blueSky')
    expect(system).toContain('食材一覧にある id だけ')
  })
})
