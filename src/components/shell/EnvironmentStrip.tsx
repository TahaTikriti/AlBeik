import { environmentBadge } from '@/lib/environment'

const TONES = {
  demo: 'bg-charcoal text-white',
  test: 'bg-green-deep text-white',
  live: 'bg-red text-white',
} as const

/** Which copy of the site this is, so a test order is never mistaken for a real one. */
export function EnvironmentStrip() {
  const badge = environmentBadge()
  if (!badge) return null
  return (
    <p className={`label px-gutter py-1.5 text-center text-[0.62rem] tracking-[0.12em] ${TONES[badge.tone]}`}>
      {badge.text}
    </p>
  )
}
