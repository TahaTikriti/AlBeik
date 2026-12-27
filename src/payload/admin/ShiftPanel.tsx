'use client'
import { useState, useEffect } from 'react'
import type { Shift } from '@/lib/hours/shift'

export function ShiftPanel({
  initialNow,
  shift,
  revision,
  zone,
  prep,
}: {
  initialNow: number
  shift: Shift
  revision: number
  zone: string
  prep: number
}) {
  const [health, setHealth] = useState('')
  async function check() {
    setHealth('Checking…')
    try {
      const result = await fetch('/api/globals/site-settings/health', { cache: 'no-store' })
      if (!result.ok) throw Error()
      setHealth((await result.json()).message)
    } catch {
      setHealth('Could not check the catalog. Refresh and try again.')
    }
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(change: Record<string, unknown>) {
    setBusy(true)
    setError('')
    try {
      const result = await fetch('/api/globals/site-settings/shift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...change, revision }),
      })
      if (!result.ok)
        throw Error((await result.json()).error || 'Could not save. Refresh and try again.')
      window.location.reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check connection')
      setBusy(false)
    }
  }
  const [now, setNow] = useState(initialNow)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(id)
  }, [])
  const time = (value?: string) =>
    value && Date.parse(value) > now
      ? new Date(value).toLocaleTimeString('en-US', {
          timeZone: zone,
          hour: 'numeric',
          minute: '2-digit',
        })
      : null
  return (
    <section className="ab-shift">
      <h2 className="ab-dash__h2">Pickup controls · Kansas City time</h2>
      {(['pause', 'busy'] as const).map((action) => {
        const until = time(action === 'pause' ? shift.pauseUntil : shift.busyUntil)
        return (
          <div key={action}>
            <strong>
              {action === 'pause'
                ? 'Pause new pickups'
                : `Busy kitchen · ${prep} → ${prep + 15} min prep`}
              {until ? ` · active until ${until}` : ''}
            </strong>
            <div>
              {[15, 30, 60, ...(until ? [0] : [])].map((minutes) => (
                <button
                  disabled={busy}
                  type="button"
                  key={minutes}
                  onClick={() => run({ action, minutes })}
                >
                  {minutes ? `${minutes} min` : 'End now'}
                </button>
              ))}
            </div>
          </div>
        )
      })}
      <details>
        <summary>Scheduling · {shift.scheduling?'Online and phone':'Phone only'}</summary>
        <p>Online slots cover the next 24 hours. Payment and kitchen tickets go through immediately. Staff must hold future tickets until prep time.</p>
        <button type="button" disabled={busy} onClick={()=>{
         if(shift.scheduling||window.confirm('Enable prepaid scheduled pickups? Tickets print immediately. Confirm the kitchen can hold them.'))void run({action:'scheduling',enabled:!shift.scheduling})
        }}>{shift.scheduling?'Switch to phone only':'Enable online scheduling'}</button>
      </details>
      <small>Applies to new orders only. Normal hours still apply when a timer ends.</small>
      <details>
        <summary>Special pickup hours ({shift.holidays?.length ?? 0})</summary>
        <p>
          Choose a date. Leave both times empty for a full-day closure. Saving replaces that date
          only.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void run({
              action: 'holiday',
              ...Object.fromEntries(new FormData(event.currentTarget)),
            })
          }}
        >
          <label>
            Date
            <input name="date" type="date" required />
          </label>
          <label>
            Open
            <input name="opens" type="time" />
          </label>
          <label>
            Close
            <input name="closes" type="time" />
          </label>
          <button disabled={busy}>Save date</button>
        </form>
        {shift.holidays?.map((row) => (
          <p key={row.date}>
            {row.date} · {row.opens ? row.opens + ' – ' + row.closes : 'Closed'}{' '}
            <button
              disabled={busy}
              type="button"
              onClick={() => run({ action: 'remove', date: row.date })}
            >
              Restore weekly hours
            </button>
          </p>
        ))}
      </details>
      <div>
        <button type="button" disabled={health === 'Checking…'} onClick={check}>
          Check Clover connection
        </button>{' '}
        <span role="status">{health}</span>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
