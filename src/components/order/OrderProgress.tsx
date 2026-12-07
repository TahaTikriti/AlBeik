'use client'

import { useEffect, useState } from 'react'

import { copy } from '@/theme/copy'
import { Mustache } from '@/theme/motifs'

/**
 * The wait between tapping Pay and the confirmation, said out loud: a ring
 * that keeps turning, what is happening right now (the line moves on every
 * few seconds, so a slow card never looks stuck), three bars filling up, and
 * "keep this page open". The checkout and the confirmation page show the
 * same thing, so the wait reads as one continuous step.
 */
export function OrderProgress({ steps, startAt = 0 }: { steps: readonly string[]; startAt?: number }) {
  const [step, setStep] = useState(Math.min(startAt, steps.length - 1))
  useEffect(() => {
    const timers = [2500, 6500].map((ms) => setTimeout(() => setStep((n) => Math.min(n + 1, steps.length - 1)), ms))
    return () => timers.forEach(clearTimeout)
  }, [steps.length])
  return (
    <div role="status" aria-live="polite" className="grid justify-items-center gap-5 text-center">
      <span aria-hidden className="relative grid size-20 place-items-center">
        <span className="absolute inset-0 rounded-full border-4 border-white/15" />
        <span className="absolute inset-0 rounded-full border-4 border-red border-t-transparent motion-safe:animate-spin" />
        <Mustache className="h-3 w-auto text-white" />
      </span>
      <p className="max-w-[16ch] font-display text-[1.7rem] leading-[1.05] uppercase">{steps[step]}</p>
      <span aria-hidden className="flex gap-1.5">
        {steps.map((_, n) => (
          <span
            key={n}
            className={`h-1.5 w-9 rounded-full transition-colors duration-500 ${n < step ? 'bg-red' : n === step ? 'bg-red motion-safe:animate-pulse' : 'bg-white/15'}`}
          />
        ))}
      </span>
      <p className="text-small text-ink-muted">{copy.checkout.keepOpen}</p>
    </div>
  )
}
