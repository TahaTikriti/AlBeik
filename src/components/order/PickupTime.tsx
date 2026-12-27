'use client'
import { useEffect, useState } from 'react'
import { pollWhileVisible } from './pollWhileVisible'
type Props = {
  value: string
  onChange: (value: string) => void
  timeZone: string
  phone: string | null
  disabled: boolean
}
export function PickupTime({ value, onChange, timeZone, phone, disabled }: Props) {
  const [options, setOptions] = useState<string[]>([])
  useEffect(() => {
    let stopped = false
    const refresh = async () => {
      try {
        const response = await fetch('/order/pickup/availability', { cache: 'no-store' })
        if (!response.ok) return
        const data = await response.json()
        if (!stopped) setOptions(data.slots ?? [])
      } catch {
        /* The server still checks the selected time at payment. */
      }
    }
    const stop = pollWhileVisible(refresh, 60000)
    return () => {
      stopped = true
      stop()
    }
  }, [])
  return (
    <div className="grid gap-2">
      {options.length || value ? (
        <label className="grid gap-2">
          Pickup time · Kansas City
          <select
            className="min-h-tap rounded-control border border-white/30 bg-black px-3 text-white"
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
          >
            <option value="">As soon as possible</option>
            {value && !options.includes(value) && (
              <option value={value} disabled>
                Recheck selected time
              </option>
            )}
            {options.map((slot) => (
              <option key={slot} value={slot}>
                {new Date(slot).toLocaleString('en-US', {
                  timeZone,
                  weekday: 'long',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {phone && (
        <a
          href={phone}
          className="inline-flex min-h-11 items-center text-small text-red-text underline underline-offset-4"
        >
          Call to schedule pickup
        </a>
      )}
    </div>
  )
}
