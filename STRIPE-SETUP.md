# Stripe setup

1. Run `supabase-schema.sql` in the Supabase SQL Editor.
2. Install and log in to the Supabase CLI.
3. Deploy both functions:

```powershell
supabase functions deploy create-checkout-session
supabase functions deploy stripe-webhook
```

4. Add these Supabase Edge Function secrets:

```powershell
supabase secrets set STRIPE_SECRET_KEY=sk_test_...
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
supabase secrets set SITE_URL=https://your-site.example
```

5. In Stripe Dashboard, create a webhook pointing to:

`https://YOUR_PROJECT_REF.supabase.co/functions/v1/stripe-webhook`

Subscribe to `checkout.session.completed`.

The browser only uses the public Supabase anon key. Never put `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, or the Supabase service role key in `.env.local`.
