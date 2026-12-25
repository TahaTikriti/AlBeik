# Pickup recovery and website analytics

## Release checklist

1. Run the locked install, type check, lint, tests and OpenNext production build. Apply the pickup recovery migration before enabling the new worker. Use a separate staging database for integration tests. The repository's default test deployment shares the production database.
2. Keep the existing cron secret configured. The production worker uses it for an internal POST to /cron/pickup-recovery every minute from 16:00 to 04:59 UTC, which covers the opening hours in Kansas City. The morning price sync retains its own schedule. A merchant can recover its past orders even when new orders are switched off.
3. Admin → Web orders shows unconfirmed tickets until staff acknowledge receipt. To notify staff outside that screen set PICKUP_ALERT_WEBHOOK_URL to an HTTPS endpoint. The JSON contains event ticket_unconfirmed and the Clover orderId. The receiver must deduplicate Idempotency-Key and respond with 2xx after accepting the alert. Failures retry after two minutes. Treat the URL as a secret. A requested print alone does not establish that the kitchen received paper.
4. For payments in review, inspect the original order, charges and authorizations in Clover. Only confirm unpaid when the outcome is certain. The server verifies both Clover records after a payment submission. An ambiguous response keeps the hold. With a lost order creation response, check for an orphan manually using the pickup name and time. Never reprint before checking with the kitchen.
5. In staging, test a delayed charge with both tabs closed, overlapping recovery jobs, a lost create response and a printer outage. Verify one payment, one order, correct modifiers and one ticket or acknowledged alert. Test decline, refund and wallet flows on the target hardware before enabling payments. Confirm combo choices against the actual merchant catalog. Demo choices do not change Clover inventory.

## Analytics setup

Set NEXT_PUBLIC_UMAMI_WEBSITE_ID in the production `vars` of wrangler.jsonc (it is public: every page contains it) and deploy again, because it is read at build time. Umami's free Hobby plan covers 1 website, 100,000 events a month and 6 months of history, without API access, so use Umami's own dashboard. On a paid plan, add UMAMI_API_KEY (a secret, never committed) to `.env.cloudflare.production` to show the figures in Admin → Website analytics. Until then that page links to Umami. An unavailable service displays missing data separately from measured zeroes.

Check the home page, a menu item and a pickup attempt in a clean browser. Compare page views and action counts against the Umami dashboard. Repeat a confirmation page load and check that it does not create another paid order. Use the live filter to exclude demo, sandbox and ordering-off periods. Tag campaign links with utm_source, utm_medium and utm_campaign. Never put customer details in campaign labels.

For visitor drop-off, configure an ordered Umami funnel for dish_view, add_to_bag, checkout_started and payment_submitted. The admin page reports event counts including repeat actions. It counts sales independently using paid production web orders. No customer or payment identifiers are sent to Umami. Gross sales include tax and do not subtract subsequent POS refunds.

## Recovery behavior

The job leases up to five eligible orders per run with row locks and skips other merchants before limiting. Pending, cleanup and review work becomes eligible again after 1, 5 and 15 minutes respectively. Reads can reconcile an existing charge. Recovery never sends a new payment. A matching phone and verified quote cannot start another checkout while the previous one is pending or under review. A second tab is also blocked for 90 seconds from the start of a successful attempt.

For rollback, stop the minute schedule and restore the preceding worker before reverting schema changes. Preserve the checkout journal and review active holds and outstanding kitchen alerts before removing any recovery data.
