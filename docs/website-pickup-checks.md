# Website pickup checks

## If a paid order has no ticket

1. In **Admin → Web orders today**, use the Clover order ID to identify the order. **Check ticket in Clover** reads the print flags for that order's items. It never submits a payment or a print request.
2. If Clover shows some or all items printed, compare them with the kitchen's copy. If the ticket is missing, staff can print the original order from **Clover Orders**. Check with the kitchen first to avoid preparing the food twice.
3. If Clover reports a missing default printing device, open **Setup → Devices** on the merchant's Clover device and select the station that should receive print requests. Check its order printer and online ordering preferences. Being online in the local Printers app alone does not establish that Clover can route a web order to the device. [Clover device setup](https://docs.clover.com/dev/docs/faqs) · [Print events and item flags](https://docs.clover.com/dev/docs/printing-orders-rest-api)

For a checkout still waiting on payment, look up the original attempt and its Clover payment. Resolve an uncertain charge before asking the customer to pay again. A missing ticket does not indicate a declined payment.

## Engineer and shop checks before launch

| Area | What to check |
| --- | --- |
| Test version | Record the sandbox deployment URL and Git commit. Exercise a successful order with a modifier, a decline, a refresh while waiting, and a changed price or sold-out choice. |
| Menu | The morning job at 10:00 UTC links new dishes to Clover by name and updates display prices from the live catalog. Staff use **Link dishes to Clover and update prices** for an immediate run, or the item picker when names differ. The website retains its own dish titles and photos. In checkout, verify the configured Online Pickup order type, base price, combo, sizes, modifiers, stock and tax. |
| Shop acceptance | Confirm pickup hours in Site settings. Set **Online ordering** to **On** for the test. On the restaurant's Station Duo, verify a single authorized test order produces one charge, the correct automatic kitchen ticket including modifiers, and the order in Admin → Web orders. Verify the refund in Clover. Set Online ordering back to Off until the shop accepts the result. |
| Apple Pay | Serve the repository's association file on the exact checkout hostname, verify the domain in Clover, then test a wallet payment on a supported device. A matching file on the workers.dev hostname alone does not establish verification for the restaurant domain. |
| Credentials | Use the ecommerce private key for charges and the server-side Platform token for orders and printing. Printing requires Orders Read/Write. Configure the production secrets and email sender in the production environment. |
| Later features | Online discounts, loyalty enrollment and points, and automatic cleanup of settled orders need separate implementation. Keeping a pickup phone number alone does not enroll the customer. Settle retention rules for payment attempts separately so cleanup preserves duplicate-charge protection. |
