# Hosting on Cloudflare

The site runs as a Cloudflare Worker (Next.js through [OpenNext](https://opennext.js.org/cloudflare)) on the Workers Paid plan ($5/month). The database is still Neon Postgres.

| Copy | Address | Clover |
|---|---|---|
| Production (`albeik`) | https://albeik.us (www redirects; also albeik.tekrititaha.workers.dev) | live keys; real charges only when the admin sets Online ordering to On |
| Test (`albeik-test`) | https://albeik-test.tekrititaha.workers.dev | sandbox, test cards only, open at any hour |

Both copies share the database, the photos and the page cache.

## What's where

All of these are in Cloudflare account `66beebf917c095e8a92f3bd804f9582c` and declared in `wrangler.jsonc`.

- **Worker `albeik` / `albeik-test`.** The site. Entry point `worker.js`, which wraps OpenNext's build to add an edge cache for resized photos and the morning cron.
- **Hyperdrive `HYPERDRIVE`.** A pooled connection to Neon's direct (unpooled) address. Caching is off, so the admin always sees fresh data.
- **R2 `albeik-media`.** Photos and the hero video uploaded in the admin.
- **R2 `albeik-cache`.** Rendered pages. The test copy uses the `incremental-cache-test` prefix.
- **D1 `albeik-tags`.** Records which pages the admin has refreshed since they were rendered.
- **Images binding.** Resizes photos for `next/image`.
- **Cron `0 10 * * *`.** Production only. Every morning at 10:00 UTC it calls `/cron/clover-prices` with `CRON_SECRET`, which links new dishes to Clover and updates prices.

## Settings and secrets

Non-secret settings (`SERVER_URL`, `MEDIA_URL`, `CLOVER_ENV`) are `vars` in `wrangler.jsonc`.

Secrets live in two gitignored files at the repo root, `.env.cloudflare.production` and `.env.cloudflare.test`:

```
DATABASE_URL=            # Neon pooled address (only used at build time)
DATABASE_URL_UNPOOLED=   # Neon direct address: migrations and the local emulator; never sent to the Worker
PAYLOAD_SECRET=          # openssl rand -hex 32; same value in both files
CRON_SECRET=             # production only
CLOVER_MERCHANT_ID=      # the five Clover values: sandbox in test, live in production
CLOVER_PUBLIC_KEY=
CLOVER_PRIVATE_KEY=
CLOVER_API_TOKEN=
CLOVER_PICKUP_ORDER_TYPE_ID=
```

On deploy, every line except `DATABASE_URL_UNPOOLED` is uploaded as a Worker secret. Changing a value means editing the file and deploying again. Changing `PAYLOAD_SECRET` signs every admin out.

## Deploying

You need Node 22.19 or newer, pnpm, and `pnpm exec wrangler login` once.

```
pnpm deploy:test          # scripts/deploy.sh test
pnpm deploy:production    # scripts/deploy.sh production (runs database migrations first)
```

The script deploys the **last commit**, not uncommitted changes. It builds in a clean checkout because OpenNext copies any local `.env*` file into the Worker. A deploy takes about three minutes. Pages are cached in R2, so content saved in the admin shows up without a deploy.

`pnpm preview` runs the built site locally in Cloudflare's runtime (`wrangler dev`).

**Rolling back:** Cloudflare dashboard → Workers & Pages → `albeik` → Deployments → pick an earlier one → Rollback. A rollback doesn't undo database migrations.

## Staging: testing hours, pauses and reports

The test copy normally shares the real database and takes orders at any hour, so it can't test opening hours, pauses, busy periods, special dates or the sales report. To test those:

1. In Neon, make a branch of the database.
2. In Cloudflare, make a Hyperdrive for the branch's direct address (caching off), and put its ID under `env.test.hyperdrive` in `wrangler.jsonc`. Give that copy its own R2 bucket for photos too, or don't delete photos there: they are the real site's.
3. In `.env.cloudflare.test`, set both database addresses to the branch and add `PICKUP_STAGING=1`.
4. Run the migrations on the branch: `DATABASE_URL="<the branch's direct address>" pnpm migrate`. `pnpm deploy:test` doesn't run them.
5. `pnpm deploy:test`, then set Online ordering to On in the staging admin. Payments still go to the Clover sandbox.

Never set `PICKUP_STAGING` while the test copy uses the real database: changing hours or pausing there would change the real site.

## Things that differ from Vercel

- The build uses webpack (`next build --webpack`). Turbopack's output for drizzle-kit doesn't load on Workers.
- There is no sharp, so the admin's crop tool is off. Focal points still work, and photos are resized by Cloudflare Images.
- Admin passwords: Payload hashes them with 600,000 rounds of PBKDF2 and Cloudflare's built-in stops at 100,000, so `src/lib/workers-pbkdf2.ts` does those rounds in JavaScript. Same hash, a bit slower. Each admin's stored password moves to this format at their next sign-in, and a version from before 25 December 2026 can't read it: **after that, don't roll back to an older deployment, and deploy both copies together** (they share the database), or nobody can sign in there.
- Photo links are absolute (`MEDIA_URL`), because OpenNext's resizer only fetches relative links from static assets. The data layer rewrites relative upload links stored in the database (`src/lib/data/mappers.ts`).
- Clover calls use `redirect: "error"`, which needs the `fetch_redirect_error` compatibility flag.
- Resized photos are cached at the edge only on the custom domain. `workers.dev` addresses have no cache, so every photo there is resized on each request (about 1–2 s).
- Logs: dashboard → Workers & Pages → `albeik` → Observability, or `pnpm exec wrangler tail albeik`. Lines reading "This socket has been closed" come from closing each request's database connection and are harmless.

## DNS and email

The albeik.us zone is on this Cloudflare account (Free plan). Since 24 December 2026 Namecheap points to its nameservers `cash.ns.cloudflare.com` and `josephine.ns.cloudflare.com`. The email records (MX to ppe-hosted.com, SPF, the Microsoft and Google verification TXT records, `autodiscover` and `email` CNAMEs) were copied from the old zone and must stay **DNS only** (grey cloud). The website records are added by the Worker's custom domains: Workers & Pages → `albeik` → Settings → Domains & Routes.

## Vercel

The old Vercel project `albeik-us` is kept only because Neon was created through Vercel's integration, so the database is billed and managed there. Its git deployments should stay switched off (Settings → Git → Disconnect), so pushes don't rebuild it. To leave Vercel entirely, transfer the Neon project to a Neon account of its own (Neon console → project settings → transfer). The database address stays the same.
