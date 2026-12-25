import { describe, it, expect } from 'vitest'
import { buildNyogiRequestText, parsePastedMenuProposals } from '../menuProposalExchange'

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

describe('buildNyogiRequestText', () => {
  it('指示・返答形式・在庫JSONを含む', () => {
    const text = buildNyogiRequestText({
      ingredients: [
        { id: 'ing-001', name: '牛肉', unit: 'g', quantity: 2000, costPrice: 3 },
        { id: 'ing-002', name: '玉ねぎ', unit: '個', quantity: null, costPrice: null },
      ],
      existingDishNames: ['カレー'],
    })
    expect(text).toContain('"proposals"')
    expect(text).toContain('"id": "ing-001"')
    expect(text).toContain('"name": "牛肉"')
    expect(text).toContain('"quantity": null')
    expect(text).toContain('"existingDishNames"')
    expect(text).toContain('カレー')
  })
})

describe('parsePastedMenuProposals', () => {
  it('素のJSON（proposals形式）を通す', () => {
    const r = parsePastedMenuProposals(JSON.stringify({ proposals: [good] }), validIds)
    expect(r).toEqual({ ok: true, proposals: [good] })
  })

  it('コードフェンス付きでも読み取る', () => {
    const text = '```json\n' + JSON.stringify({ proposals: [good] }) + '\n```'
    const r = parsePastedMenuProposals(text, validIds)
    expect(r.ok && r.proposals).toEqual([good])
  })

  it('前後に説明文があっても読み取る', () => {
    const text = `提案です。\n${JSON.stringify({ proposals: [good] })}\n気に入ったものがあればどうぞ。`
    const r = parsePastedMenuProposals(text, validIds)
    expect(r.ok && r.proposals).toEqual([good])
  })

  it('提案の配列そのものも受け付ける', () => {
    const r = parsePastedMenuProposals(JSON.stringify([good]), validIds)
    expect(r.ok && r.proposals).toEqual([good])
  })

  it('説明文の中の括弧に惑わされない', () => {
    const withBrace = { ...good, description: '焚き火（直火）で焼く{串焼き}です' }
    const r = parsePastedMenuProposals(JSON.stringify({ proposals: [withBrace] }), validIds)
    expect(r.ok && r.proposals).toEqual([withBrace])
  })

  it('存在しない食材IDを含む案を弾き、残りを通す', () => {
    const bad = { ...good, name: '謎料理', ingredients: [{ itemId: 'ing-999', quantity: 1 }] }
    const r = parsePastedMenuProposals(JSON.stringify({ proposals: [bad, good] }), validIds)
    expect(r.ok && r.proposals).toEqual([good])
  })

  it('形式が不正な案だけならエラー', () => {
    const bad = { name: '', suggestedPrice: -100, ingredients: [] }
    const r = parsePastedMenuProposals(JSON.stringify({ proposals: [bad] }), validIds)
    expect(r.ok).toBe(false)
  })

  it('JSONでないテキストはエラー', () => {
    expect(parsePastedMenuProposals('提案できませんでした', validIds).ok).toBe(false)
    expect(parsePastedMenuProposals('', validIds).ok).toBe(false)
    expect(parsePastedMenuProposals('{"proposals": [', validIds).ok).toBe(false)
  })

  it('空の提案はエラー', () => {
    expect(parsePastedMenuProposals('{"proposals":[]}', validIds).ok).toBe(false)
  })

  it('同じ食材の重複は数量を合算する', () => {
    const dup = {
      ...good,
      ingredients: [
        { itemId: 'ing-001', quantity: 100 },
        { itemId: 'ing-001', quantity: 50 },
      ],
    }
    const r = parsePastedMenuProposals(JSON.stringify({ proposals: [dup] }), validIds)
    expect(r.ok && r.proposals[0].ingredients).toEqual([{ itemId: 'ing-001', quantity: 150 }])
  })
})
