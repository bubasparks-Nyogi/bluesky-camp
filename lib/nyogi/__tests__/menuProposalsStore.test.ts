import { describe, it, expect, vi } from 'vitest'

// supabaseAdmin の実接続を避ける（判定関数のみテストする）
vi.mock('@/lib/supabase', () => ({ supabaseAdmin: {} }))

import { isMissingMenuProposalsTableError } from '../menuProposalsStore'

describe('isMissingMenuProposalsTableError', () => {
  it('PostgreSQL undefined_table (42P01) を検出する', () => {
    expect(isMissingMenuProposalsTableError({
      code: '42P01',
      message: 'relation "public.menu_proposals" does not exist',
    })).toBe(true)
  })

  it('PostgREST PGRST205 を検出する', () => {
    expect(isMissingMenuProposalsTableError({
      code: 'PGRST205',
      message: "Could not find the table 'public.menu_proposals' in the schema cache",
    })).toBe(true)
  })

  it('コードなしでもテーブル不在メッセージを検出する', () => {
    expect(isMissingMenuProposalsTableError({
      message: 'relation "menu_proposals" does not exist',
    })).toBe(true)
  })

  it('無関係なエラーは検出しない', () => {
    expect(isMissingMenuProposalsTableError({
      code: '23505',
      message: 'duplicate key value violates unique constraint',
    })).toBe(false)
    expect(isMissingMenuProposalsTableError({
      message: 'relation "items" does not exist',
    })).toBe(false)
    expect(isMissingMenuProposalsTableError(null)).toBe(false)
    expect(isMissingMenuProposalsTableError(undefined)).toBe(false)
  })
})
