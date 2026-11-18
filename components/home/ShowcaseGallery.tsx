'use client'
import { useState } from 'react'

interface Props { images: string[]; title: string }

export default function ShowcaseGallery({ images, title }: Props) {
  const [idx, setIdx] = useState(0)
  if (images.length === 0) return null
  const total = images.length

  return (
    <div className="relative">
      <div className="relative aspect-video bg-warm-100 overflow-hidden">
        <img src={images[idx]} alt={title} className="w-full h-full object-cover" />
        {total > 1 && (
          <>
            <button
              onClick={() => setIdx(i => (i - 1 + total) % total)}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center text-lg"
              aria-label="前"
            >‹</button>
            <button
              onClick={() => setIdx(i => (i + 1) % total)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center text-lg"
              aria-label="次"
            >›</button>
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
              {images.map((_, i) => (
                <button key={i} onClick={() => setIdx(i)}
                  className={`w-1.5 h-1.5 rounded-full ${i === idx ? 'bg-white' : 'bg-white/40'}`}
                  aria-label={`${i + 1}枚目`} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
