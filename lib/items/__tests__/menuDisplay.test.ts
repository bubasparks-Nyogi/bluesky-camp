import { describe, it, expect } from 'vitest'
import { selectMenuDisplayTargets } from '../menuDisplay'

describe('selectMenuDisplayTargets', () => {
  it('未掲載の紐付け品目だけを対象にする', () => {
    expect(selectMenuDisplayTargets(
      ['a', 'b', 'c'],
      [
        { id: 'a', onMenuDisplay: false },
        { id: 'b', onMenuDisplay: true },
        { id: 'c', onMenuDisplay: null },
      ],
    )).toEqual(['a', 'c'])
  })

  it('マスタが見つからない id は対象外にする', () => {
    expect(selectMenuDisplayTargets(
      ['a', 'missing'],
      [{ id: 'a', onMenuDisplay: false }],
    )).toEqual(['a'])
  })

  it('重複した id は1件にまとめる', () => {
    expect(selectMenuDisplayTargets(
      ['a', 'a', 'a'],
      [{ id: 'a', onMenuDisplay: false }],
    )).toEqual(['a'])
  })

  it('紐付けが無ければ空を返す', () => {
    expect(selectMenuDisplayTargets([], [{ id: 'a', onMenuDisplay: false }])).toEqual([])
  })

  it('全て掲載済みなら空を返す', () => {
    expect(selectMenuDisplayTargets(
      ['a', 'b'],
      [
        { id: 'a', onMenuDisplay: true },
        { id: 'b', onMenuDisplay: true },
      ],
    )).toEqual([])
  })
})
