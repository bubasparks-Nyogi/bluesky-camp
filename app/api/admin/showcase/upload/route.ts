import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { createSupabaseServerClient } from '@/lib/supabase-server'

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE = 10 * 1024 * 1024

/** 紹介コンテンツ用の画像を photos バケットにアップロードし、publicUrl を返す。 */
export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const fd = await req.formData()
  const file = fd.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'file が必要です' }, { status: 400 })
  if (!ALLOWED_MIME.includes(file.type)) return NextResponse.json({ error: 'JPEG/PNG/WebP/GIF のみ' }, { status: 400 })
  if (file.size > MAX_SIZE) return NextResponse.json({ error: '10MB を超えています' }, { status: 413 })

  const ext = (file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')
  const filename = `showcase-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const bytes = new Uint8Array(await file.arrayBuffer())
  const { error: upErr } = await supabaseAdmin.storage.from('photos').upload(filename, bytes, {
    contentType: file.type, upsert: false,
  })
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 })
  const { data: { publicUrl } } = supabaseAdmin.storage.from('photos').getPublicUrl(filename)
  return NextResponse.json({ url: publicUrl })
}
