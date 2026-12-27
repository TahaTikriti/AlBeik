import { describe, expect, it } from 'vitest'
import type { SiteSetting } from '@/payload-types'
import { toSite } from './mappers'

const site = (showCatering?: boolean, linkUrl = '/catering') =>
  toSite(
    {
      siteName: 'AlBeik',
      showCatering,
      banner: { enabled: true, text: 'Order ahead', linkUrl },
    } as SiteSetting,
    'https://albeik.us',
  )

describe('catering visibility', () => {
  it('hides catering for existing settings and suppresses catering promotions', () => {
    expect(site()).toMatchObject({ showCatering: false, banner: null })
    expect(site(false, 'https://albeik.us/catering?ref=promo').banner).toBeNull()
  })
  it('restores promotions when enabled and preserves regular offers when hidden', () => {
    expect(site(true)).toMatchObject({ showCatering: true, banner: { linkUrl: '/catering' } })
    expect(site(false, '/menu').banner?.linkUrl).toBe('/menu')
  })
})
