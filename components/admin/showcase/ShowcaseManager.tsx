'use client'
import { useState, useRef } from 'react'

type Category = 'pet' | 'beach' | 'facility' | 'sightseeing'

interface ShowcaseItem {
  id: string
  category: Category
  title: string
  description: string | null
  image_urls: string[]
  video_url: string | null
  sort_order: number
  is_published: boolean
}

const CATEGORIES: { value: Category; label: string; emoji: string }[] = [
  { value: 'pet',         label: 'ペット紹介',   emoji: '🐾' },
  { value: 'beach',       label: 'おすすめの浜', emoji: '🏖️' },
  { value: 'facility',    label: '施設案内',     emoji: '🏛️' },
  { value: 'sightseeing', label: '観光スポット', emoji: '🗺️' },
]

interface Props { initial: ShowcaseItem[] }

const emptyForm = () => ({
  category: 'pet' as Category,
  title: '',
  description: '',
  imageUrls: [] as string[],
  videoUrl: '',
  sortOrder: 0,
  isPublished: true,
})

export default function ShowcaseManager({ initial }: Props) {
  const [items, setItems] = useState<ShowcaseItem[]>(initial)
  const [filter, setFilter] = useState<Category | 'all'>('all')
  const [form, setForm] = useState(emptyForm())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const shown = filter === 'all' ? items : items.filter(i => i.category === filter)

  const uploadImage = async (file: File) => {
    setUploading(true); setError(null)
    try {
      const fd = new FormData(); fd.append('file', file)
      const res = await fetch('/api/admin/showcase/upload', { method: 'POST', body: fd })
      const json = await res.json()
      if (!res.ok) { setError(json.error ?? 'アップロード失敗'); return null }
      return json.url as string
    } finally { setUploading(false) }
  }

  const onSelectFile = async (f: File | null) => {
    if (!f) return
    const url = await uploadImage(f)
    if (url) setForm(prev => ({ ...prev, imageUrls: [...prev.imageUrls, url] }))
    if (fileRef.current) fileRef.current.value = ''
  }

  const removeImage = (u: string) => {
    setForm(prev => ({ ...prev, imageUrls: prev.imageUrls.filter(x => x !== u) }))
  }

  const startEdit = (it: ShowcaseItem) => {
    setEditingId(it.id)
    setForm({
      category: it.category, title: it.title, description: it.description ?? '',
      imageUrls: it.image_urls, videoUrl: it.video_url ?? '',
      sortOrder: it.sort_order, isPublished: it.is_published,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => { setEditingId(null); setForm(emptyForm()) }

  const submit = async () => {
    setSaving(true); setError(null)
    try {
      const body = {
        category: form.category, title: form.title, description: form.description,
        imageUrls: form.imageUrls, videoUrl: form.videoUrl,
        sortOrder: form.sortOrder, isPublished: form.isPublished,
      }
      const res = editingId
        ? await fetch(`/api/admin/showcase/${editingId}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
          })
        : await fetch('/api/admin/showcase', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
          })
      const json = await res.json()
      if (!res.ok) { setError(json.error ?? '保存に失敗しました'); return }
      if (editingId) {
        setItems(list => list.map(x => x.id === editingId ? { ...x, ...{
          category: form.category, title: form.title, description: form.description,
          image_urls: form.imageUrls, video_url: form.videoUrl || null,
          sort_order: form.sortOrder, is_published: form.isPublished,
        } } : x))
      } else {
        setItems(list => [...list, json.item])
      }
      cancelEdit()
    } finally { setSaving(false) }
  }

  const remove = async (it: ShowcaseItem) => {
    if (!confirm(`「${it.title}」を削除しますか？`)) return
    const res = await fetch(`/api/admin/showcase/${it.id}`, { method: 'DELETE' })
    if (res.ok) setItems(list => list.filter(x => x.id !== it.id))
  }

  const togglePublish = async (it: ShowcaseItem) => {
    const next = !it.is_published
    const res = await fetch(`/api/admin/showcase/${it.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublished: next }),
    })
    if (res.ok) setItems(list => list.map(x => x.id === it.id ? { ...x, is_published: next } : x))
  }

  const catLabel = (c: Category) => CATEGORIES.find(x => x.value === c)!

  return (
    <div className="space-y-6">
      {/* 追加・編集フォーム */}
      <div className="bg-white border border-warm-100 rounded-xl p-5">
        <h2 className="font-bold text-warm-700 mb-3">{editingId ? '編集中' : '新規追加'}</h2>
        {error && <p className="text-red-500 text-sm mb-2">{error}</p>}
        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-warm-500 mb-1">カテゴリ</label>
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value as Category })}
              className="w-full border border-warm-200 rounded-lg px-3 py-2 text-sm">
              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-warm-500 mb-1">タイトル</label>
            <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="例: 看板犬「マル」" className="w-full border border-warm-200 rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="mt-3">
          <label className="block text-xs text-warm-500 mb-1">説明</label>
          <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
            rows={4} placeholder="紹介文をここに..." className="w-full border border-warm-200 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="mt-3">
          <label className="block text-xs text-warm-500 mb-1">画像</label>
          <div className="flex gap-2 flex-wrap mb-2">
            {form.imageUrls.map(u => (
              <div key={u} className="relative w-24 h-24 rounded-lg overflow-hidden border border-warm-200 group">
                <img src={u} alt="" className="w-full h-full object-cover" />
                <button onClick={() => removeImage(u)} type="button"
                  className="absolute top-1 right-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full opacity-80 hover:opacity-100">×</button>
              </div>
            ))}
          </div>
          <input ref={fileRef} type="file" accept="image/*"
            onChange={e => onSelectFile(e.target.files?.[0] ?? null)}
            disabled={uploading} className="text-sm" />
          {uploading && <span className="text-xs text-warm-500 ml-2">アップロード中...</span>}
        </div>
        <div className="mt-3 grid md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-warm-500 mb-1">動画 URL（YouTube）</label>
            <input type="url" value={form.videoUrl} onChange={e => setForm({ ...form, videoUrl: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=..." className="w-full border border-warm-200 rounded-lg px-3 py-2 text-sm" />
            <p className="text-[10px] text-warm-400 mt-1">YouTube の「共有」でコピーした URL を貼り付けてください（YouTube 以外は表示できません）</p>
          </div>
          <div>
            <label className="block text-xs text-warm-500 mb-1">表示順（小さい順に上）</label>
            <input type="number" value={form.sortOrder} onChange={e => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })}
              className="w-full border border-warm-200 rounded-lg px-3 py-2 text-sm text-right" />
          </div>
        </div>
        <label className="flex items-center gap-2 mt-3 text-sm text-warm-600">
          <input type="checkbox" checked={form.isPublished} onChange={e => setForm({ ...form, isPublished: e.target.checked })} />
          公開する（ホームページに表示）
        </label>
        <div className="mt-4 flex gap-2">
          <button onClick={submit} disabled={saving || !form.title.trim()}
            className="bg-warm-500 hover:bg-warm-600 text-white font-bold px-4 py-2 rounded-lg text-sm disabled:opacity-40">
            {saving ? '保存中...' : (editingId ? '更新' : '追加')}
          </button>
          {editingId && (
            <button onClick={cancelEdit} className="border border-warm-200 text-warm-500 hover:bg-warm-100 px-4 py-2 rounded-lg text-sm">
              キャンセル
            </button>
          )}
        </div>
      </div>

      {/* フィルタ */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilter('all')}
          className={`text-xs px-3 py-1 rounded-full border ${filter === 'all' ? 'bg-warm-500 text-white border-warm-500' : 'border-warm-200 text-warm-500'}`}>
          すべて（{items.length}）
        </button>
        {CATEGORIES.map(c => {
          const n = items.filter(i => i.category === c.value).length
          return (
            <button key={c.value} onClick={() => setFilter(c.value)}
              className={`text-xs px-3 py-1 rounded-full border ${filter === c.value ? 'bg-warm-500 text-white border-warm-500' : 'border-warm-200 text-warm-500'}`}>
              {c.emoji} {c.label}（{n}）
            </button>
          )
        })}
      </div>

      {/* 一覧 */}
      <div className="space-y-3">
        {shown.length === 0 && <p className="text-warm-400 text-sm text-center py-6">まだ登録がありません</p>}
        {shown.map(it => {
          const cat = catLabel(it.category)
          return (
            <div key={it.id} className={`border rounded-xl p-4 ${it.is_published ? 'bg-white border-warm-100' : 'bg-warm-50 border-warm-200 opacity-70'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="text-xs bg-warm-100 text-warm-600 px-2 py-0.5 rounded-full">{cat.emoji} {cat.label}</span>
                    <span className="font-bold text-warm-700">{it.title}</span>
                    {!it.is_published && <span className="text-xs bg-warm-200 text-warm-600 px-2 py-0.5 rounded-full">非公開</span>}
                    <span className="text-xs text-warm-400">順序 {it.sort_order}</span>
                  </div>
                  {it.description && <p className="text-warm-500 text-sm whitespace-pre-line mb-2">{it.description}</p>}
                  {it.image_urls.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap">
                      {it.image_urls.map(u => (
                        <img key={u} src={u} alt="" className="w-16 h-16 object-cover rounded border border-warm-100" />
                      ))}
                    </div>
                  )}
                  {it.video_url && <p className="text-xs text-warm-400 mt-2">🎥 動画: {it.video_url}</p>}
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button onClick={() => startEdit(it)}
                    className="text-xs bg-warm-100 hover:bg-warm-200 text-warm-700 px-3 py-1 rounded-lg">編集</button>
                  <button onClick={() => togglePublish(it)}
                    className={`text-xs px-3 py-1 rounded-lg ${it.is_published ? 'bg-warm-100 text-warm-600 hover:bg-warm-200' : 'bg-green-500 text-white hover:bg-green-600'}`}>
                    {it.is_published ? '非公開' : '公開'}
                  </button>
                  <button onClick={() => remove(it)}
                    className="text-xs bg-red-50 text-red-500 hover:bg-red-100 px-3 py-1 rounded-lg">削除</button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
