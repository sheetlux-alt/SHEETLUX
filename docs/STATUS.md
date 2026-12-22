# SheetLux status

This file says what is implemented, what needs an external account, and what needs hardware.
It is written from what exists in this repository. Nothing here claims a live test that was
not run.

## Verified in this environment

| Check | Result |
| --- | --- |
| `npm install` | Passed |
| `npx tsc --noEmit` | Passed, no errors |
| `npm run build` | Passed. 36 routes compiled, middleware bundled. |
| Dev server smoke test | `/`, `/stores`, `/login`, `/register`, `/help` return 200; private routes redirect (307). |
| Responsive check | No horizontal overflow at 390, 768, 1280 px. Screenshots reviewed. |
| SQL migrations against a real Postgres | **Not run.** No Docker or local Postgres on this machine. Review the SQL before production, or run it on a staging Supabase project first. |

Nothing else was executed. The app was not opened in a browser, no order was placed, no
payment was made, and no print job reached a printer.

## Implemented, server-enforced

- Buyer storefront with real approved-shop listings, search by name/area/city/PIN, filters.
- Per-shop price lists. Quotes are computed in a SQL function from published prices.
- Document upload (PDF/JPG/PNG, 20 MB), magic-byte check, server-side page count with pdf-lib.
- Order creation in one SQL function: re-prices the order, snapshots the price, records the
  commission rule, writes the ledger entry and status history.
- Buyer dashboard: orders, active/completed views, order detail with private signed downloads,
  timeline, notifications, profile.
- Merchant application, status screen, resubmission after rejection.
- Admin approval that creates the shop and owner membership in one transaction.
- Admin suspend/reactivate, audit log for every privileged action.
- Merchant desk: overview, orders, order detail with print settings, prices (12 combinations),
  services, print queue, devices, revenue/commission ledger, monthly statements, profile.
- Admin console: platform analytics from real rows, merchant management, live order monitor
  (Supabase Realtime), settings, commission, settlements, audit.
- Maintenance mode, online payment switch, cash-at-store switch, enforced in the SQL order
  function and in the server actions, not only in the UI.
- Cashfree order creation, checkout opening, server-side payment verification, webhook
  signature verification, idempotent webhook events, refund state handling.
- Printing agent API: one-time pairing, hashed device tokens, heartbeat, atomic job claim,
  signed document links, status reporting.
- Windows agent source: DPAPI token storage, printer discovery, SumatraPDF and shell adapters,
  PyInstaller build script.
- RLS on every table. Orders, payments and print jobs are not writable by browser roles.
- Noindex headers on `/partner-desk`, `/platform-console`, `/dashboard`.

## Needs an external account or key

| Feature | Needs |
| --- | --- |
| Email/password signup and reset | Supabase email provider, URL configuration, templates (see SETUP) |
| Google sign in | Google Cloud OAuth client, Supabase provider, redirect allow list |
| Online payments | Cashfree account with KYC, API keys (`CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`), `CASHFREE_ENV`, webhook, switch turned on |
| Merchant payouts | A real settlement process or Cashfree split / payouts onboarding (not wired) |
| Email notifications | Not wired to an email provider. In-app notifications are persisted. |
| Production deployment | Vercel project, domain, environment variables |
| Admin account | Run `scripts/grant-admin.mjs` once |

## Needs hardware or a real environment test

| Feature | Needs |
| --- | --- |
| Printing | A Windows PC, a Xerox (or other) printer, the .exe, a paired shop |
| Colour, duplex, copies | SumatraPDF plus a driver that honours those options. Test each model. |
| Printer status accuracy | Depends on the installed driver. Only spooler-level states are reported. |
| Scanner and other services | Listed as shop services. No hardware integration. |
| GPS distance sorting | Browser location permission; coordinates are optional for shops |
| Realtime in production | Realtime enabled on the Supabase project (migrations add tables) |

## Known gaps

- DOC, DOCX, PPT, PPTX are rejected with a clear message. A conversion service (for example
  LibreOffice on the server or a document API) is required before they can enter the queue.
- Page ranges are stored as a count. The agent prints `1-N` when the count is smaller than
  the page count. Exact non-contiguous ranges need the range string stored on the item,
  which is a schema change.
- Email sending is not implemented. Add a provider (Resend, Postmark, SES) in a server action
  or an Edge Function.
- Merchant payouts are recorded, not executed.
- Malware scanning of uploads is not implemented. Add a scan step before printing.
- Reviews exist in the schema and display, but there is no review form yet.
- The marketplace uses one currency (INR).
- The pairing endpoint has no rate limit. Add edge rate limiting before a public launch.
- There is no automated cleanup that marks a device offline when heartbeats stop. The UI
  shows the last seen time; add a scheduled job to flip stale devices to offline.

## Suggested production sequence

1. Staging Supabase project. Apply migrations. Fix any SQL issue found there.
2. Grant yourself admin. Approve one real shop. Publish its prices.
3. Place a cash order. Walk the full order status path.
4. Configure Cashfree sandbox keys. Complete a test payment. Replay the webhook.
5. Pair the agent on the shop PC. Print a 1-page PDF, then a duplex colour PDF.
6. Only then point the domain and turn on online payments.
