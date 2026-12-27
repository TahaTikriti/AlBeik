'use client'
import { useState, useEffect } from 'react'
import { labels, stages, type Stage } from '@/lib/pickup-card/fulfillment'
import { attempts } from './bag/checkoutClient'
export function TrackOrder() {
  const [stage, setStage] = useState<Stage | null>(null)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const attemptId = attempts.last()
    if (!attemptId) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      if (stopped || document.hidden) return
      try {
        const response = await fetch('/order/pickup/tracking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ attemptId }),
          signal: AbortSignal.timeout(10000),
        })
        if (!response.ok) throw Error()
        const { stage } = await response.json()
        if (stopped) return
        if (!stages.includes(stage)) throw Error()
        setStage(stage)
        setOffline(false)
        if (stage === 'completed') {
          stopped = true
          return
        }
      } catch {
        if (!stopped) setOffline(true)
      }
      if (!stopped) timer = setTimeout(poll, 20000)
    }
    const resume = () => {
      clearTimeout(timer)
      void poll()
    }
    document.addEventListener('visibilitychange', resume)
    void poll()
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [])
  return (
    <div className="grid gap-2" role="status">
      {stage && <strong className="font-display text-2xl uppercase">{labels[stage]}</strong>}
      {offline && (
        <span className="text-small text-ink-muted">
          Kitchen updates unavailable. Your payment is confirmed.
        </span>
      )}
    </div>
  )
}
