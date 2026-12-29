# Catering and search settings

Owners, managers and editors can open **Catering** and **SEO** from the dashboard. The kitchen role has no editing access. Each editor keeps up to 20 versions. Saving updates the public content on the next refresh if the page is visible.

## Change the catering menu

1. Open **Website → Catering → Menu** at `/admin/globals/catering`. Expand a section and an item. The collapsed rows show prices and availability.
2. Use **Add Item** or **Add Section** to create entries. Drag the rows into order. Enter the dollar price, price unit and portions separately. Confirm dietary labels with the kitchen. Choose an optional photo with descriptive alt text.
3. Uncheck **Available** to hide a dish or check **Hide this entire section** to pause a category. Empty sections disappear. Use the row menu to remove an entry permanently from the current menu.
4. Set instructions, policies, advance notice, phone and email under **Ordering & contact**. A blank phone falls back to the restaurant number. Save. Catering has its own prices and no online checkout or Clover sync.
5. Only an owner or manager can enable the public page through **Site settings → General → Show catering**. Editing catering leaves this switch alone. While hidden, the URL redirects to the menu.

## Search and sharing

Open **Website → SEO** at `/admin/globals/page-seo` for Home, Menu, Our story or Visit. Use **Catering → SEO** for catering. Edit the full search title, description and social photo. The preview updates as you type. Blank fields use defaults. Individual dish pages use the dish name, description and photo. Search engines may rewrite snippets and take time to recrawl. Canonical URLs are automatic.

## Staging and release

- Back up the database. On isolated staging run `pnpm migrate` before starting the new build. Migration `20261229_174126_catering_editor` creates the two globals and their version tables and imports 51 dishes in 12 sections once. No separate seed command is needed. Reverting this migration drops the new content and history.
- Confirm both globals load. Check the counts and the original prices. Verify kitchen and signed-out requests cannot read or update either raw global. Check editor saves and restoring a version.
- Keep production visibility unchanged. On staging only, test both visibility states, empty sections, item reordering, a photo, contact fallback and a price change. Inspect the public page, sitemap, canonical, share image and menu JSON-LD. Check mobile layouts. Confirm the regular menu and pickup totals are unaffected.
- Run CI, a production build and full tests before release. Deploy the migration ahead of the new app. For an app rollback leave the additive tables in place and preserve the backup.
