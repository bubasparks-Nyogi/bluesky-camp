import { describe, it, expect } from 'vitest'
import { isAllowedVideoUrl } from '../videoUrl'

describe('isAllowedVideoUrl', () => {
  it('YouTube の各形式を許可', () => {
    expect(isAllowedVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true)
    expect(isAllowedVideoUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(true)
    expect(isAllowedVideoUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(true)
    expect(isAllowedVideoUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toBe(true)
  })
  it('自前 Supabase Storage を許可', () => {
    expect(isAllowedVideoUrl('https://frdiafkdjeaslhwlvfxa.supabase.co/storage/v1/object/public/photos/a.mp4')).toBe(true)
  })
  it('それ以外は拒否', () => {
    expect(isAllowedVideoUrl('https://vimeo.com/12345')).toBe(false)
    expect(isAllowedVideoUrl('http://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(false)
    expect(isAllowedVideoUrl('https://evil.example.com/youtube.com/watch?v=dQw4w9WgXcQ')).toBe(false)
    expect(isAllowedVideoUrl('javascript:alert(1)')).toBe(false)
  })
})
