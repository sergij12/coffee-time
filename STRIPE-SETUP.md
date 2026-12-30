# Stripe setup

1. Run `supabase-schema.sql` in the Supabase SQL Editor.
2. Install and log in to the Supabase CLI.
3. Deploy both functions:

```powershell
supabase functions deploy create-checkout-session
supabase functions deploy stripe-webhook --no-verify-jwt
```

Stripe does not send a Supabase key, so `stripe-webhook` must run with JWT verification off (in the Dashboard: Edge Functions → stripe-webhook → Settings → "Verify JWT" off). The function checks the Stripe signature itself. Without this every webhook gets 401 and orders never become paid.

4. Add these Supabase Edge Function secrets:

```powershell
supabase secrets set STRIPE_SECRET_KEY=sk_test_...
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
supabase secrets set SITE_URL=https://your-site.example
# optional, for local testing of card payments:
supabase secrets set ALLOWED_ORIGINS=http://localhost:3000
```

`create-checkout-session` answers only to `SITE_URL` (and `ALLOWED_ORIGINS`) and needs the `public_token` column, so run `supabase/migrations/20261229120000_security_hardening.sql` before deploying it.

5. In Stripe Dashboard, create a webhook pointing to:

`https://YOUR_PROJECT_REF.supabase.co/functions/v1/stripe-webhook`

Subscribe to `checkout.session.completed`.

Check the endpoint URL letter by letter: with a typo Stripe answers "Failed to connect to remote host" and nothing reaches Supabase. After fixing it, open the webhook → **Event deliveries**, pick the failed event and press **Resend**. Then copy the webhook's **Signing secret** into `STRIPE_WEBHOOK_SECRET`.

Even without a working webhook, a guest who returns from Stripe sees the right status: the site calls `create-checkout-session` with `action: 'verify'`, which asks Stripe about the order's session.

The browser only uses the public Supabase anon key. Never put `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, or the Supabase service role key in `.env.local`.
