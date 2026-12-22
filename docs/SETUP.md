# SheetLux setup

## 1. Requirements

- Node.js 20 or newer
- A Supabase project
- A Cashfree Payments account (for online payments)
- Optional: a Windows PC with a printer for the agent

## 2. Install the web app

```bash
npm install
cp .env.example .env.local
```

Fill `.env.local`:

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same page, anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page, service role key. Server only. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, `https://sheetlux.in` in production |
| `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY` | Cashfree Dashboard → Developers → API Keys (App ID and Secret Key). Server only. |
| `CASHFREE_ENV` | `sandbox` for test keys, `production` for live keys. |
| `AGENT_TOKEN_PEPPER` | A long random string. Changing it revokes all paired agents. |

Never commit `.env.local`. Never put the service role key in browser code or in the agent.

## 3. Database

Apply these files in order, in the Supabase SQL editor:

1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_functions.sql`
3. `supabase/migrations/0003_policies.sql`
4. `supabase/migrations/0004_print_job_index.sql`
5. `supabase/migrations/0005_profile_links.sql`
6. `supabase/migrations/0006_cashfree_provider.sql`

Or with the Supabase CLI:

```bash
supabase link --project-ref <your-ref>
supabase db push
```

The migrations create the private `documents` bucket, enable RLS on every table, and add
Realtime to orders, notifications, print jobs and devices.

Do not re-run `0001` on an existing database. It is written for an empty project.

Optional development seed (example prices for approved shops, never for production):

```sql
-- after at least one shop is approved
\i supabase/seed.dev.sql
```

## 4. Auth

### Email and password

Enabled by default. Supabase sends a confirmation email. Two options:

**A. Use the built-in confirmation link (simplest).** In Supabase → Authentication → URL
Configuration set:

- Site URL: `https://sheetlux.in`
- Redirect URLs: `https://sheetlux.in/auth/confirm`, `https://sheetlux.in/auth/callback`,
  `http://localhost:3000/auth/confirm`, `http://localhost:3000/auth/callback`

**B. Use the app's token endpoint.** In Authentication → Email Templates → Confirm signup,
set the link to:

```
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard
```

For password recovery, set:

```
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password
```

### Google

1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID (Web application).
2. Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
3. In Supabase → Authentication → Providers → Google: enable, paste Client ID and Client Secret.
4. Add `https://sheetlux.in/auth/callback` and `http://localhost:3000/auth/callback` to the
   Supabase redirect allow list.

The app sends users to `/auth/callback`, which exchanges the code server-side.

## 5. First super administrator

1. Register a normal account in the app.
2. On a trusted machine with the service role key in `.env.local`:

```bash
node scripts/grant-admin.mjs owner@example.com
```

3. Sign in and open `/platform-console`.

There is no public endpoint that grants admin. Do not add one.

## 6. Cashfree

1. Complete Cashfree Payments account activation and KYC. Online payments do not work before that.
2. Create API keys (sandbox first) from Dashboard → Developers → API Keys and put the
   App ID and Secret Key in `.env.local` / Vercel as `CASHFREE_APP_ID` and
   `CASHFREE_SECRET_KEY`. Set `CASHFREE_ENV=sandbox` for test keys and `production` for live keys.
3. Add a webhook: Dashboard → Developers → Webhooks → Add.
   - URL: `https://sheetlux.in/api/payments/webhook`
   - Events: `PAYMENT_SUCCESS_WEBHOOK`, `PAYMENT_FAILED_WEBHOOK`, `PAYMENT_USER_DROPPED_WEBHOOK`, `REFUND_STATUS_CHANGE_WEBHOOK`
   - Cashfree signs webhooks with the Secret Key. There is no separate webhook secret.
4. In `/platform-console/settings`, turn **Online payment** on only after the keys are set.

The app creates a Cashfree order with a payment session. The browser opens Cashfree
Checkout with the session id. After checkout closes, `/api/payments/verify` asks the
Cashfree API for the payment status and marks the order paid only if Cashfree reports a
successful payment for the exact amount. The webhook at `/api/payments/webhook` is checked
with the Cashfree signature (`x-webhook-signature` + `x-webhook-timestamp`). Duplicate
webhooks are ignored by a unique event id.

Marketplace money: Cashfree Checkout collects the full amount to the SheetLux account.
Merchant earnings are recorded in `commission_ledger` and `monthly_statements`. Paying
merchants is a separate settlement step. Automated split payouts require Cashfree split
payments / payouts setup, which is not wired in.

## 7. Deploy to Vercel

1. Push the `SheetLux` folder to a Git repository.
2. Import it in Vercel. Framework: Next.js. Build: `npm run build`.
3. Add every variable from `.env.example` in Vercel → Settings → Environment Variables
   (Production and Preview). Use production values only in Production.
4. Add the domain `sheetlux.in` and set `NEXT_PUBLIC_SITE_URL=https://sheetlux.in`.
5. No rewrites are needed: the App Router serves `/`, `/partner-desk` and `/platform-console`
   directly, including on refresh.
6. Redeploy after changing environment variables.

`.env.local` is ignored by Git. Confirm it is not in the repository before you push.

## 8. Printing agent

See [print-agent/README.md](../print-agent/README.md) and
[AGENT_PROTOCOL.md](AGENT_PROTOCOL.md).

## 9. Operational checklist after deployment

- [ ] Migrations applied
- [ ] Bucket `documents` exists and is private
- [ ] Email provider working (send a test signup)
- [ ] Google provider works
- [ ] First admin granted
- [ ] Cashfree keys set and test payment completed
- [ ] Webhook receives a test event
- [ ] Payment switches set as intended
- [ ] Commission model reviewed
- [ ] One shop approved, prices published, one order placed end to end
- [ ] Agent paired, one job printed
