import { supabaseAdmin } from '@/lib/supabase'
import ShowcaseManager from '@/components/admin/showcase/ShowcaseManager'

export const revalidate = 0
export const metadata = { title: '紹介コンテンツ管理 | @blueSky 管理' }

export default async function ShowcasePage() {
  const { data } = await supabaseAdmin
    .from('showcase_items').select('*').order('category').order('sort_order').order('created_at')
  return (
    <div>
      <h1 className="text-2xl font-serif font-bold text-warm-700 mb-2">紹介コンテンツ管理</h1>
      <p className="text-warm-400 text-sm mb-6">ホームページの「@blueSkyと高島の魅力」セクションに掲載する内容を管理します。写真・YouTube 動画に対応。</p>
      <ShowcaseManager initial={data ?? []} />
    </div>
  )
}
