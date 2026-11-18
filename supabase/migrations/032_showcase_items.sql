-- supabase/migrations/032_showcase_items.sql
-- ホームページ「@blueSkyと高島の魅力」セクション用の紹介コンテンツ管理
-- カテゴリ: pet=ペット紹介 / beach=おすすめの浜 / facility=施設案内 / sightseeing=観光スポット

CREATE TABLE IF NOT EXISTS showcase_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category     text NOT NULL CHECK (category IN ('pet', 'beach', 'facility', 'sightseeing')),
  title        text NOT NULL,
  description  text,
  image_urls   text[] NOT NULL DEFAULT '{}',   -- 複数画像 URL（photos バケットの publicUrl）
  video_url    text,                            -- YouTube 埋め込み URL または動画ファイル URL
  sort_order   integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_showcase_category ON showcase_items (category, sort_order) WHERE is_published = true;
ALTER TABLE showcase_items ENABLE ROW LEVEL SECURITY;
