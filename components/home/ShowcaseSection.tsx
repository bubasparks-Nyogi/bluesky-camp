import ShowcaseGallery from './ShowcaseGallery'

type Category = 'pet' | 'beach' | 'facility' | 'sightseeing'

interface ShowcaseItem {
  id: string
  category: Category
  title: string
  description: string | null
  image_urls: string[]
  video_url: string | null
}

interface Props { items: ShowcaseItem[] }

const CATEGORY_META: Record<Category, { label: string; emoji: string; tagline: string }> = {
  pet:         { label: 'ペット紹介',   emoji: '🐾', tagline: 'PETS' },
  beach:       { label: 'おすすめの浜', emoji: '🏖️', tagline: 'BEACHES' },
  facility:    { label: '施設案内',     emoji: '🏛️', tagline: 'FACILITIES' },
  sightseeing: { label: '観光スポット', emoji: '🗺️', tagline: 'SIGHTSEEING' },
}
const CATEGORY_ORDER: Category[] = ['pet', 'beach', 'facility', 'sightseeing']

export default function ShowcaseSection({ items }: Props) {
  if (items.length === 0) return null

  const grouped = new Map<Category, ShowcaseItem[]>()
  for (const it of items) {
    const arr = grouped.get(it.category) ?? []
    arr.push(it)
    grouped.set(it.category, arr)
  }

  return (
    <section id="showcase" className="py-20 px-4 bg-warm-50">
      <div className="max-w-5xl mx-auto">
        <h2 className="font-serif text-2xl md:text-3xl text-warm-600 text-center mb-2">@blueSky と高島の魅力</h2>
        <p className="text-center text-warm-400 mb-14 text-sm tracking-widest">DISCOVER</p>

        <div className="space-y-16">
          {CATEGORY_ORDER.filter(c => grouped.has(c)).map(cat => {
            const meta = CATEGORY_META[cat]
            const list = grouped.get(cat)!
            return (
              <div key={cat}>
                <div className="mb-6">
                  <h3 className="font-serif text-xl text-warm-700 flex items-center gap-2">
                    <span>{meta.emoji}</span>
                    <span>{meta.label}</span>
                  </h3>
                  <p className="text-xs tracking-widest text-warm-400">{meta.tagline}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {list.map(it => (
                    <article key={it.id} className="bg-white rounded-2xl overflow-hidden shadow-md">
                      {it.image_urls.length > 0 && <ShowcaseGallery images={it.image_urls} title={it.title} />}
                      <div className="p-5">
                        <h4 className="font-serif text-lg text-warm-700 font-bold mb-2">{it.title}</h4>
                        {it.description && <p className="text-warm-500 text-sm leading-relaxed whitespace-pre-line">{it.description}</p>}
                        {it.video_url && <VideoEmbed url={it.video_url} />}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function VideoEmbed({ url }: { url: string }) {
  const yt = extractYouTubeId(url)
  if (yt) {
    return (
      <div className="mt-4 aspect-video rounded-lg overflow-hidden">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${yt}`}
          title="紹介動画"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full"
        />
      </div>
    )
  }
  return (
    <div className="mt-4">
      <video src={url} controls className="w-full rounded-lg" />
    </div>
  )
}

function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{11})/,
  ]
  for (const p of patterns) {
    const m = url.match(p)
    if (m) return m[1]
  }
  return null
}
