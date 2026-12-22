# Testing report

## What was executed

On 13 December 2026, in `Desktop/SheetLux`:

| Command | Result |
| --- | --- |
| `npm install` | Success |
| `npx tsc --noEmit` | Success, 0 errors |
| `npm run build` | Success, all routes compiled |
| `python -m compileall print-agent` | Success |
| Dev server with placeholder Supabase values | Started on :3100 |
| `/`, `/stores`, `/login`, `/register`, `/help` | HTTP 200, rendered |
| `/dashboard`, `/partner-desk`, `/platform-console` while signed out | 307 to `/login` |
| Horizontal overflow check at 390, 768 and 1280 px (`node scripts/ui-check.mjs`) | None |
| Visual review of desktop and mobile home, and sign in | Rendered as designed |

The SQL migrations were reviewed but not executed: this machine has no Docker and no local
Postgres. The pages were run in headless Chrome with a dummy Supabase URL, so database-backed
screens showed their connection error state. Payments, auth round trips and printing were not
exercised.

## Manual test plan

Use a staging Supabase project and Cashfree sandbox keys. Run these in order.

### Scenario 1 — Merchant registration

1. Register a new account, open `/partner-desk/apply`, fill every field, submit.
2. Expect: redirect to `/partner-desk/status` with "Under review".
3. Expect: `/stores` does not list the shop.
4. Expect: `/partner-desk/orders` redirects to the status page.
5. Check the admin console: badge "New shop application"; a notification exists.

### Scenario 2 — Approval

1. As admin, `/platform-console/merchants`, open Pending, click Approve shop.
2. Expect: `shops` row created, `shop_members` owner row, status approved.
3. As the merchant, `/partner-desk` now shows the dashboard.
4. Set prices on `/partner-desk/prices`, save.
5. Expect: `/stores/<slug>` shows those prices.
6. Reject a second application with a reason. Expect the merchant sees the reason and can
   resubmit; the store is not listed.

### Scenario 3 — Buyer order

1. Sign in as a buyer, find the shop, open `/stores/<slug>/order`.
2. Upload a PDF. Expect: page count shown, quote appears.
3. Change colour, sides, copies, layout, page range. Expect: quote recalculates.
4. Place a cash order. Expect: one order row, status pending, snapshot stored.
5. Repeat submit with a stale request. Expect: no duplicate order from the same click.
6. Change a price, then place a new order. Expect: new price used; the old order keeps its
   original totals.

### Scenario 4 — Notifications

1. Merchant opens the order. Expect: new-order notification, correct totals.
2. Admin order monitor. Expect: the order appears without a refresh (Realtime).
3. Buyer timeline. Accept, print, mark printed, ready, collected. Expect: every step in the
   buyer timeline and notifications.

### Scenario 5 — Payment settings

1. Admin disables online payment. Expect: checkout shows no online option; a crafted
   request returns "Online payment is currently turned off".
2. Enable it with Cashfree sandbox keys. Expect: checkout opens; a test payment marks the order
   paid and accepted.
3. Disable cash at store. Expect: option hidden; a crafted cash order is rejected.

### Scenario 6 — Maintenance

1. Turn maintenance on. Expect: `/stores/<slug>/order` shows the maintenance notice and
   `create_print_order` raises MAINTENANCE_MODE.
2. Admin and merchant pages still load.
3. Turn it off. Expect normal ordering.

### Scenario 7 — Commission

1. Set 5% percentage commission. Place and collect an order.
2. Expect: ledger entry 5% of the total, settled after completed.
3. Change to 10%. Place a new order. Expect: 10% on the new one, 5% untouched on the old one.
4. `/platform-console/settlements` → generate this month. Expect one statement per shop.

### Scenario 8 — Printing agent

1. Merchant generates a pairing code.
2. On Windows: `python -m sheetlux_agent pair --url <site>`.
3. `python -m sheetlux_agent run`. Expect: device online in the partner desk.
4. Accept a paid order, click Print now. Expect: job queued.
5. Expect: the agent claims it, downloads the private file, prints, reports spooled/completed.
6. Stop the agent, click Print now on another order. Expect: job stays queued, no failure.
7. Two agents on the same shop. Expect: each job claimed once.

### Scenario 9 — Security

Run these as a normal buyer and as a merchant:

| Attempt | Expected |
| --- | --- |
| Open `/platform-console` as buyer | 404 |
| Call `approve_merchant_application` as buyer | `FORBIDDEN` error |
| Read another shop's order by id | Empty result (RLS) |
| Read another buyer's order | Empty result |
| `insert` or `update` on `orders` directly | Blocked by RLS |
| Change own `user_roles` row | No policy; blocked |
| Update `shops.is_public` as merchant | `PROTECTED_FIELDS` from the guard trigger |
| Call `claim_next_print_job` as a logged-in user | Permission denied |
| Open a document without a signed URL | Bucket is private |
| POST the webhook with a bad signature | 401 |
| Replay a webhook event | 200 duplicates ignored, no double update |

## Not tested

- Real Cashfree payment and webhook delivery
- Google OAuth round trip
- Email delivery
- Windows printing on a real printer
- Realtime on a deployed Supabase project
- Load and concurrency beyond the SQL claim design
