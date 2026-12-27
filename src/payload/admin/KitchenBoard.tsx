'use client'
import { useState } from 'react'
import { nextStage, stages, type Stage } from '@/lib/pickup-card/fulfillment'
type Ticket = {
  id: number
  cloverOrderId?: string | null
  pickupName?: string | null
  fulfillment?: Stage | null
  kitchenNote?: string | null
  scheduled?: boolean | null
  readyAt?: string | null
  lines?: { name: string; quantity: number }[] | null
}
const names = { new: 'New', preparing: 'Preparing', ready: 'Ready', completed: 'Picked up' }
export function KitchenBoard({
  tickets,
  refresh,
  timeZone,
}: {
  tickets: Ticket[]
  refresh: () => Promise<void>
  timeZone: string
}) {
  const [saving, setSaving] = useState<number | null>(null)
  const [error, setError] = useState('')
  async function advance(ticket: Ticket) {
    if (saving !== null) return
    setSaving(ticket.id)
    setError('')
    try {
      const result = await fetch('/api/web-orders/' + ticket.id + '/advance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current: ticket.fulfillment }),
      })
      if (!result.ok) throw Error()
    } catch {
      setError('Update not confirmed. Check the ticket before trying again.')
    } finally {
      await refresh()
      setSaving(null)
    }
  }
  return (
    <section className="ab-shift">
      <h2 className="ab-dash__h2">Kitchen · paid pickups</h2>
      {error && <p role="alert">{error}</p>}
      <div className="ab-board">
        {stages.map((stage) => {
          const group = tickets
            .filter((o) => o.fulfillment === stage)
            .sort((a, b) => (a.readyAt ?? '').localeCompare(b.readyAt ?? ''))
          const next = nextStage(stage)
          return (
            <section key={stage}>
              <h3>
                {names[stage]} · {group.length}
              </h3>
              {group.map((o) => (
                <article key={o.id}>
                  <strong>
                    #{o.cloverOrderId?.slice(-4).toUpperCase()} · {o.pickupName}
                  </strong>
                  <p>
                    {o.scheduled ? 'Scheduled · ' : 'Due · '}
                    {o.readyAt
                      ? new Date(o.readyAt).toLocaleString('en-US', {
                          timeZone,
                          weekday: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                      : 'Check ticket'}
                  </p>
                  {o.lines?.map((line, i) => (
                    <div key={i}>
                      {line.quantity} × {line.name}
                    </div>
                  ))}
                  {o.kitchenNote && (
                    <p>
                      <strong>Request</strong> · {o.kitchenNote}
                    </p>
                  )}
                  {next && (
                    <button type="button" disabled={saving !== null} onClick={() => advance(o)}>
                      {saving === o.id ? 'Updating…' : 'Mark ' + names[next]}
                    </button>
                  )}
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </section>
  )
}
