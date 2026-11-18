import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAllowedVideoUrl, VIDEO_URL_ERROR } from '@/lib/showcase/videoUrl'

const CATEGORIES = ['pet', 'beach', 'facility', 'sightseeing'] as const
type Category = typeof CATEGORIES[number]
const isValidCategory = (c: unknown): c is Category => CATEGORIES.includes(c as Category)

export async function GET() {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabaseAdmin
    .from('showcase_items').select('*').order('category').order('sort_order').order('created_at')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ items: data ?? [] })
}

export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'リクエスト形式が不正です' }, { status: 400 })

  const category = body.category
  if (!isValidCategory(category))
    return NextResponse.json({ error: 'カテゴリが不正です' }, { status: 400 })
  const title = String(body.title ?? '').trim()
  if (!title) return NextResponse.json({ error: 'タイトルは必須です' }, { status: 400 })
  if (typeof body.videoUrl === 'string' && body.videoUrl.trim() && !isAllowedVideoUrl(body.videoUrl))
    return NextResponse.json({ error: VIDEO_URL_ERROR }, { status: 400 })

  const { data, error } = await supabaseAdmin.from('showcase_items').insert({
    category,
    title,
    description: typeof body.description === 'string' ? body.description : null,
    image_urls: Array.isArray(body.imageUrls) ? body.imageUrls.filter(u => typeof u === 'string') : [],
    video_url: typeof body.videoUrl === 'string' && body.videoUrl.trim() ? body.videoUrl.trim() : null,
    sort_order: Number.isInteger(body.sortOrder) ? body.sortOrder : 0,
    is_published: body.isPublished !== false,
  }).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ item: data }, { status: 201 })
}
