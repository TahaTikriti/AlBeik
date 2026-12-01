export type EnvironmentBadge = { tone: 'demo' | 'test' | 'live'; text: string }

type Env = Record<string, string | undefined>

/**
 * A strip naming where payments go, on every copy of the site except the real
 * one: demo (simulated), Clover sandbox (test cards), or live keys on a test copy.
 */
export function environmentBadge(env: Env = process.env): EnvironmentBadge | null {
  const mode = env.PICKUP_MODE?.trim()
  if (mode === 'preview') return { tone: 'demo', text: 'Demo ordering · payments are simulated' }
  if (mode !== 'clover') return null
  if (env.CLOVER_ENV?.trim() !== 'production')
    return { tone: 'test', text: 'Test site · Clover sandbox · test cards only' }
  if (env.VERCEL_ENV?.trim() !== 'production')
    return { tone: 'live', text: 'Test copy with LIVE payments · real cards are charged' }
  return null
}
