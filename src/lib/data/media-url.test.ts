import { describe, expect, it } from 'vitest'

import { toImage, toMedia } from './mappers'

const photo = {
  id: 1,
  alt: 'Chicken sandwich',
  url: '/api/media/file/chicken%20sandwich.webp',
  width: 1200,
  height: 800,
  mimeType: 'image/webp',
  updatedAt: '',
  createdAt: '',
}
const BASE = 'https://albeik-test.example.workers.dev/api/media/file'

describe('photo and video links', () => {
  it('points Payload’s relative file links at MEDIA_URL, so Next.js can resize them', () => {
    expect(toImage(photo, BASE)?.url).toBe(`${BASE}/chicken%20sandwich.webp`)
    expect(
      toMedia({ ...photo, mimeType: 'video/mp4', url: '/api/media/file/loop.mp4' }, BASE)?.url,
    ).toBe(`${BASE}/loop.mp4`)
  })

  it('leaves links alone without MEDIA_URL, and links that are already absolute', () => {
    expect(toImage(photo, undefined)?.url).toBe(photo.url)
    expect(toImage({ ...photo, url: `${BASE}/a.webp` }, BASE)?.url).toBe(`${BASE}/a.webp`)
  })
})
