// Used by deploy.sh: reads .env.cloudflare.<copy> and the copy's wrangler.jsonc
// vars, writes the Worker secrets as JSON, and prints shell exports for the build.
// Usage: node deploy-settings.cjs <settings file> <production|test> <secrets.json>
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs')
const [settingsPath, copy, secretsPath] = process.argv.slice(2)
const settings = {}
for (const line of fs.readFileSync(settingsPath, 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
  if (!m) continue
  let value = m[2].trim()
  if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1)
  settings[m[1]] = value
}
const jsonc = fs
  .readFileSync('wrangler.jsonc', 'utf8')
  .split('\n')
  .filter((l) => !/^\s*\/\//.test(l))
  .join('\n')
const config = JSON.parse(jsonc)
const vars = copy === 'test' ? config.env.test.vars : config.vars
const secrets = Object.fromEntries(
  Object.entries(settings).filter(([k]) => k !== 'DATABASE_URL_UNPOOLED'),
)
fs.writeFileSync(secretsPath, JSON.stringify(secrets), { mode: 0o600 })
const quote = (v) => "'" + String(v).replace(/'/g, "'\\''") + "'"
for (const [k, v] of Object.entries({ ...settings, ...vars }))
  console.log(`export ${k}=${quote(v)}`)
