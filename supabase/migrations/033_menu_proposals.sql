-- supabase/migrations/033_menu_proposals.sql
-- にょぎ経由AI料理提案の「承認待ち提案」保存用テーブル。
-- にょぎ専用API（/api/nyogi/menu-proposals）から投入され、
-- 管理画面「商品・メニュー」で承認（料理＋レシピ登録）または却下される。
-- 適用はオーナーが Supabase SQL Editor で手動実行する（未適用でも画面は落ちない）。

CREATE TABLE IF NOT EXISTS menu_proposals (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal         jsonb NOT NULL,  -- { name, description, suggestedPrice, ingredients: [{ itemId, quantity }] }
  name             text NOT NULL,   -- proposal->>'name' の写し（一覧・重複確認用）
  status           text NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'approved', 'rejected')),
  source           text NOT NULL DEFAULT 'nyogi',
  approved_item_id uuid REFERENCES items(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  decided_at       timestamptz
);
CREATE INDEX IF NOT EXISTS idx_menu_proposals_status
  ON menu_proposals (status, created_at DESC);
-- 既存テーブルと同様、RLS有効化のみ（ポリシーなし＝サーバー側 service role からのみアクセス可）
ALTER TABLE menu_proposals ENABLE ROW LEVEL SECURITY;
