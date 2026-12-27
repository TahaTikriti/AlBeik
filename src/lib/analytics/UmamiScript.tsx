'use client'

import Script from 'next/script'
import { useEffect, useRef } from 'react'

import { flushEvents, track, rememberSource } from './index'
import { sanitizePayload } from './privacy'

// Umami must find the hook before its first automatic pageview.
if (typeof window !== 'undefined') Object.assign(window, { albeikBeforeSend: sanitizePayload })

export function UmamiScript({ tag }: { tag: 'demo' | 'test' | 'live' | 'off' }) {
  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID
  useEffect(()=>{if(websiteId)rememberSource()},[websiteId])
  if (!websiteId) return null
  return (
    <Script
      src="https://cloud.umami.is/script.js"
      data-website-id={websiteId}
      data-tag={tag}
      data-before-send="albeikBeforeSend"
      data-do-not-track="true"
      data-exclude-hash="true"
      data-errors="false"
      data-performance="false"
      strategy="afterInteractive"
      onReady={flushEvents}
    />
  )
}

/** A detail page view is distinct from opening the picker on a menu card. */
export function DishView({ item, category }: { item: string; category: string }) {
  const viewed = useRef('')
  useEffect(() => {
    if (viewed.current === item) return
    viewed.current = item
    track('dish_view', { item, category, placement: 'item' })
  }, [item, category])
  return null
}
