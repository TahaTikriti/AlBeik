#!/usr/bin/env bash
# Deploys the last commit to Cloudflare:   scripts/deploy.sh production | test
#
# Builds in a clean checkout, because OpenNext copies local .env files into the
# Worker. The build and the Worker get their settings from .env.cloudflare.<copy>
# (never committed) plus the `vars` in wrangler.jsonc. Production also runs the
# database migrations first. Needs Node 22.19+ and `wrangler login`.
set -euo pipefail

copy=${1:?usage: scripts/deploy.sh production|test}
case $copy in production) env_flag=() ;; test) env_flag=(--env test) ;; *) echo "production or test" >&2; exit 1 ;; esac

root=$(git rev-parse --show-toplevel)
settings="$root/.env.cloudflare.$copy"
[ -f "$settings" ] || { echo "Missing $settings (see docs/cloudflare.md)" >&2; exit 1; }
if [ -n "$(git -C "$root" status --porcelain --untracked-files=no)" ]; then
  echo "Note: uncommitted changes are not deployed; deploying $(git -C "$root" log -1 --format='%h %s')."
fi

# Wrangler refuses an older Node, and would do so only after the migrations have
# run, so check first. Uses the newest nvm version if the default is too old.
node_ok() { node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 19) ? 0 : 1)'; }
if ! node_ok; then
  newest=$(ls -d "$HOME"/.nvm/versions/node/v*/bin 2>/dev/null | sort -V | tail -1 || true)
  [ -z "$newest" ] || export PATH="$newest:$PATH"
fi
node_ok || { echo "Deploying needs Node 22.19 or newer; this is $(node -v)." >&2; exit 1; }

work=$(mktemp -d)
build="$work/albeik"
git -C "$root" worktree add --quiet --detach "$build" HEAD
cleanup() { git -C "$root" worktree remove --force "$build" >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
cd "$build"
pnpm install --frozen-lockfile --silent

# Settings: the copy's file, then its wrangler.jsonc vars (SERVER_URL, CLOVER_ENV),
# so pages rendered at build time match the running Worker. Every line of the
# file except the migrations-only address also becomes a Worker secret.
eval "$(node "$root/scripts/deploy-settings.cjs" "$settings" "$copy" "$work/secrets.json")"
# OpenNext's deploy step starts a local Cloudflare emulator, which wants a
# direct database address for the Hyperdrive binding.
export CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE="$DATABASE_URL_UNPOOLED"

if [ "$copy" = production ]; then
  echo "Running database migrations…"
  DATABASE_URL="$DATABASE_URL_UNPOOLED" pnpm --silent migrate
fi

echo "Building…"
pnpm exec opennextjs-cloudflare build ${env_flag[@]+"${env_flag[@]}"}
echo "Deploying…"
pnpm exec opennextjs-cloudflare deploy ${env_flag[@]+"${env_flag[@]}"} --secrets-file "$work/secrets.json"
