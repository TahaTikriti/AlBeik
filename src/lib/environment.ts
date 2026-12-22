export type EnvironmentBadge = { tone: 'demo' | 'test'; text: string }

type Env = Record<string, string | undefined>

/**
 * A strip naming where payments go, on every copy of the site except the real
 * one: demo (simulated) or the Clover sandbox (test cards).
 */
export function environmentBadge(mode: 'preview' | 'clover' | null, env: Env = process.env): EnvironmentBadge | null {
  if (mode === 'preview') return { tone: 'demo', text: 'Demo ordering · payments are simulated' }
  if (mode !== 'clover') return null
  if (env.CLOVER_ENV?.trim() !== 'production')
    return { tone: 'test', text: 'Test site · Clover sandbox · test cards only' }
  return null
}
