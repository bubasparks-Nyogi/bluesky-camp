import { describe, it, expect } from 'vitest'
import { parseMenuProposals } from '../parseMenuProposals'

const validIds = new Set(['ing-001', 'ing-002'])

const good = {
  name: '牛串焼き',
  description: '焚き火で焼く串焼きです',
  suggestedPrice: 1200,
  ingredients: [
    { itemId: 'ing-001', quantity: 150 },
    { itemId: 'ing-002', quantity: 2 },
  ],
}

describe('parseMenuProposals', () => {
  it('正常な提案を通す', () => {
    expect(parseMenuProposals({ proposals: [good] }, validIds)).toEqual([good])
  })

  it('存在しない食材IDを含む案を弾く', () => {
    const bad = { ...good, ingredients: [{ itemId: 'ing-999', quantity: 1 }] }
    expect(parseMenuProposals({ proposals: [bad, good] }, validIds)).toEqual([good])
  })

  it('形式が不正な案を弾く', () => {
    const bad = { name: '', suggestedPrice: -100, ingredients: [] }
    expect(parseMenuProposals({ proposals: [bad] }, validIds)).toEqual([])
  })

  it('応答自体が不正なら空を返す', () => {
    expect(parseMenuProposals(null, validIds)).toEqual([])
    expect(parseMenuProposals('text', validIds)).toEqual([])
    expect(parseMenuProposals({}, validIds)).toEqual([])
  })

  it('同じ食材の重複は数量を合算する', () => {
    const dup = {
      ...good,
      ingredients: [
        { itemId: 'ing-001', quantity: 100 },
        { itemId: 'ing-001', quantity: 50 },
      ],
    }
    const [p] = parseMenuProposals({ proposals: [dup] }, validIds)
    expect(p.ingredients).toEqual([{ itemId: 'ing-001', quantity: 150 }])
  })

  it('最大5件まで', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ ...good, name: `料理${i}` }))
    expect(parseMenuProposals({ proposals: many }, validIds)).toHaveLength(5)
  })
})
