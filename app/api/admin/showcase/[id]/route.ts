import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { isAllowedVideoUrl, VIDEO_URL_ERROR } from '@/lib/showcase/videoUrl'

const CATEGORIES = ['pet', 'beach', 'facility', 'sightseeing'] as const

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'リクエスト形式が不正です' }, { status: 400 })

  if (typeof body.videoUrl === 'string' && body.videoUrl.trim() && !isAllowedVideoUrl(body.videoUrl))
    return NextResponse.json({ error: VIDEO_URL_ERROR }, { status: 400 })
  if (typeof body.title === 'string' && !body.title.trim())
    return NextResponse.json({ error: 'タイトルは必須です' }, { status: 400 })

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (typeof body.title === 'string')          update.title = body.title.trim()
  if (typeof body.description === 'string')    update.description = body.description
  if (typeof body.videoUrl === 'string')       update.video_url = body.videoUrl.trim() || null
  if (typeof body.videoUrl === 'object' && body.videoUrl === null) update.video_url = null
  if (Array.isArray(body.imageUrls))           update.image_urls = body.imageUrls.filter(u => typeof u === 'string')
  if (Number.isInteger(body.sortOrder))        update.sort_order = body.sortOrder
  if (typeof body.isPublished === 'boolean')   update.is_published = body.isPublished
  if (typeof body.category === 'string' && (CATEGORIES as readonly string[]).includes(body.category))
    update.category = body.category

  const { error } = await supabaseAdmin.from('showcase_items').update(update).eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { error } = await supabaseAdmin.from('showcase_items').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
