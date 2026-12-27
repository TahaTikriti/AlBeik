# Pickup rollout through P2

**Combined staging candidate** — `codex/pickup-integration` includes [#5](https://github.com/TahaTikriti/AlBeik/pull/5) and #6 through #10, with the menu and migration conflicts resolved. Review the individual diffs in order. Use the combined branch for isolated staging. If using it for a single release after review, avoid merging the same changes again. If any PR changes, refresh the combined branch and rerun checks.

Local baseline on the combined branch — 294 passed, 5 skipped, ESLint clean. The workers-pbkdf2 suite was excluded for missing @noble/hashes. TypeScript diagnostics match the prior checkout with incomplete dependencies. No database, device or Clover checks are signed off here.

 The stack starts with #6 (closed checkout). Catering #5 is separate. Rebase later branches if squashing. Apply migrations on staging before deploying each change. Keep online scheduling off. No production rollout or payment test is implied by a passing unit test.

| Order | Branch | What to verify |
|---|---|---|
| 1 | codex/shift-controls | P0 pause, busy period, exceptions, mode confirmation, menu and service health. P1 roles and audit. P2 mobile controls. |
| 2 | codex/menu-tools | P0 early availability, missing links, editing. P1 search, dietary information, recovery and repeat orders. P2 favorites. |
| 3 | codex/pickup-insights | P1 paid orders, item demand, conversion, decline and closure reporting. |
| 4 | codex/kitchen-flow | P1 staff board and customer tracking. P2 kitchen notes. Scheduling stays phone-only by default. |

## Resume here

All four branches are implemented. **Next step — isolated staging for #6 and #7.** Use a separate database, sandbox merchant and test analytics property. Set `PICKUP_STAGING=1` there, or the sandbox copy ignores hours, pauses and special dates and shows no sales report (steps in docs/cloudflare.md). Never use the shared production database for this checklist. Record the commit, tester and evidence as each gate passes.

- [ ] [#6 Closed checkout](https://github.com/TahaTikriti/AlBeik/pull/6) — test before opening, at opening and at cutoff on an iPhone. No endless totals.
- [ ] [#7 Shift controls](https://github.com/TahaTikriti/AlBeik/pull/7) — migrate, verify roles and timed changes below.
- [ ] [#8 Menu and bag](https://github.com/TahaTikriti/AlBeik/pull/8) — migrate, verify phone scheduling, edit and reorder.
- [ ] [#9 Reports](https://github.com/TahaTikriti/AlBeik/pull/9) — check event privacy and reconcile sandbox orders.
- [ ] [#10 Kitchen flow](https://github.com/TahaTikriti/AlBeik/pull/10) — migrate, check receipt updates, Clover print and pickup notes. Confirm disabled scheduling rejects a supplied time server-side. Test actual Apple Pay on a supported device with a verified sandbox domain.
- [ ] Check catering #5 together with the stack. Preserve all four migrations in timestamp order and pass showCatering through MenuBrowser to MenuSection.
- [ ] Run clean CI install, full tests, types, lint and production build. Obtain release approval separately. Leave online scheduling off.

### Shift controls implemented
Run 20261227_110000_shift before starting this version. Current admins keep owner access. New accounts default to editor. Owners manage accounts. Managers control pickup, content and reports. Editors manage public content. Kitchen staff handle orders. Verify with separate logins on staging, including forbidden direct requests. Confirm live/demo/off by typing the new mode. Test pause, expiry, 15 extra prep minutes and a dated pickup closure in Kansas City time. Check that a paid order remains visible. Health distinguishes configured credentials from a verified payment. The manual catalog probe reads only. Audit covers staff changes to prices, availability, site settings and shift controls.

### Customer menu implemented
Run 20261227_120000_dish_notes. Enter verified allergen text in Dishes, never infer it from tags. Test search with “shawerma”, device favorites, sold-out removal and replacements, cancel and save an edit, and order again after a successful sandbox payment. Repeats use current prices and require explicit checkout. The schedule CTA calls the shop.

### Reports implemented
On the free plan use Umami Events for pickup_funnel (stage), pickup_blocked (reason), apple_pay_result (outcome), pickup_paid (channel). No customer identifiers, notes or search terms are sent. Apple Pay reports sheet callbacks, not failures before a callback or confirmed bank declines. The ordered funnel counts each step once per tab, excludes skipped steps, and is not an exact abandonment cohort. Source is the first coarse referrer or campaign observed in a tab. Compare sales to Clover using paid orders, not client events. Check 24h, 7d and 30d views. API rankings are limited to returned rows.

### Kitchen and scheduling implemented
Run 20261227_130000_fulfillment. The board advances paid, merchant-matched orders one step at a time. Kitchen staff must advance tickets manually. Review historical orders in the existing list. Keep the receipt tab open to follow progress. No SMS is sent. Verify special requests on an actual Clover kitchen ticket before launch. Customer text is a request, never an allergy guarantee.

**Scheduling defaults to phone only.** Do not enable in production. The optional control is in Dashboard → Scheduling. Online orders pay now and print immediately, including future orders. The kitchen must hold those tickets manually. Test only on an isolated staging database because the existing test copy can share the production database.
