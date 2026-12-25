// app/page.tsx
export const revalidate = 60

import Hero            from '@/components/home/Hero'
import Experience      from '@/components/home/Experience'
import Facilities      from '@/components/home/Facilities'
import MenuSection     from '@/components/home/MenuSection'
import ShowcaseSection from '@/components/home/ShowcaseSection'
import Plan            from '@/components/home/Plan'
import Rules           from '@/components/home/Rules'
import BookingCalendar from '@/components/home/BookingCalendar'
import Access          from '@/components/home/Access'
import Contact         from '@/components/home/Contact'
import FaqSection      from '@/components/home/FaqSection'
import ReviewSection    from '@/components/home/ReviewSection'
import NewsSection from '@/components/home/NewsSection'
import { supabaseAdmin } from '@/lib/supabase'
import { fetchSiteSettings } from '@/lib/site-settings'
import { effectiveDisplayStatus, type ComponentStock } from '@/lib/items/displayStatus'

async function getPhotos(section: 'hero' | 'facilities') {
  const { data } = await supabaseAdmin
    .from('photos').select('id, url, caption')
    .eq('section', section).order('sort_order')
  return data ?? []
}

async function getFaqs() {
  const { data } = await supabaseAdmin
    .from('faqs').select('id, question, answer, category')
    .eq('is_published', true).order('category').order('sort_order')
  return data ?? []
}

async function getMenuItems() {
  const { data } = await supabaseAdmin
    .from('items')
    .select('id, name, category, unit, sale_price, display_status, track_inventory, current_quantity')
    .eq('is_active', true).eq('on_menu_display', true)
    .order('category').order('sort_order').order('name')
  const items = data ?? []

  // 料理（dish）はレシピ構成食材の在庫で売り切れを判定する
  const dishIds = items.filter(it => it.category === 'dish').map(it => it.id)
  const componentsByDish = new Map<string, ComponentStock[]>()
  if (dishIds.length > 0) {
    const { data: comps } = await supabaseAdmin
      .from('item_components').select('parent_item_id, component_item_id, quantity')
      .in('parent_item_id', dishIds)
    const componentIds = Array.from(new Set((comps ?? []).map(c => c.component_item_id)))
    const stockById = new Map<string, { trackInventory: boolean; currentQuantity: number | null }>()
    if (componentIds.length > 0) {
      const { data: compItems } = await supabaseAdmin
        .from('items').select('id, track_inventory, current_quantity').in('id', componentIds)
      for (const ci of compItems ?? [])
        stockById.set(ci.id, {
          trackInventory: Boolean(ci.track_inventory),
          currentQuantity: ci.current_quantity,
        })
    }
    for (const c of comps ?? []) {
      const stock = stockById.get(c.component_item_id)
      if (!stock) continue
      const arr = componentsByDish.get(c.parent_item_id) ?? []
      arr.push({ ...stock, requiredQuantity: Number(c.quantity) })
      componentsByDish.set(c.parent_item_id, arr)
    }
  }

  // 在庫ゼロの品目は表示時に自動で「売り切れ」にする（display_status は書き換えない）
  return items.map(it => ({
    id: it.id,
    name: it.name,
    category: it.category,
    unit: it.unit,
    sale_price: it.sale_price,
    display_status: effectiveDisplayStatus({
      displayStatus: it.display_status,
      trackInventory: Boolean(it.track_inventory),
      currentQuantity: it.current_quantity,
      components: componentsByDish.get(it.id),
    }),
  }))
}

async function getShowcaseItems() {
  const { data } = await supabaseAdmin
    .from('showcase_items').select('id, category, title, description, image_urls, video_url')
    .eq('is_published', true).order('category').order('sort_order').order('created_at')
  return data ?? []
}

export default async function HomePage() {
  const [heroPhotos, facilityPhotos, faqs, settings, menuItems, showcaseItems] = await Promise.all([
    getPhotos('hero'),
    getPhotos('facilities'),
    getFaqs(),
    fetchSiteSettings().catch(() => null),
    getMenuItems(),
    getShowcaseItems(),
  ])

  return (
    <main>
      <Hero photos={heroPhotos} />
      <NewsSection />
      <Experience />
      <Facilities photos={facilityPhotos} />
      <MenuSection items={menuItems} />
      <ShowcaseSection items={showcaseItems} />
      <Plan />
      <Rules />
      <section id="booking" className="py-20 px-4 bg-warm-100">
        <div className="max-w-sm mx-auto text-center">
          <h2 className="font-serif text-2xl md:text-3xl text-warm-600 mb-2">空き確認</h2>
          <p className="text-warm-400 mb-10 text-sm tracking-widest">BOOKING</p>
          <BookingCalendar />
        </div>
      </section>
      <Access
        address={settings?.address}
        phone={settings?.phone}
        checkinTime={settings?.checkinTime}
        checkoutTime={settings?.checkoutTime}
      />
      <FaqSection faqs={faqs} />
      <ReviewSection />
      <Contact />
      <footer className="bg-warm-700 text-warm-300 text-center py-6 text-xs">
        <div className="mb-3 flex justify-center gap-4">
          <a href="/help"    className="text-warm-200 hover:text-white">使い方ガイド</a>
          <a href="/access"  className="text-warm-200 hover:text-white">アクセス</a>
          <a href="/reserve" className="text-warm-200 hover:text-white">ご予約</a>
        </div>
        <p>© 2026 @blueSky. All rights reserved.</p>
        <p className="mt-1">滋賀県高島市安曇川町川島1478-5</p>
      </footer>
    </main>
  )
}
