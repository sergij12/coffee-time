<div align="center">

<img src="public/favicon.svg" width="72" height="72" alt="Coffee Time logo" />

# Coffee Time

**Coffee shop website with online ordering, card payments, order tracking and an admin panel.**

[![Live demo](https://img.shields.io/badge/demo-coffeetime1--one.vercel.app-D9964E?style=for-the-badge&logo=vercel&logoColor=white)](https://coffeetime1-one.vercel.app/)

![React](https://img.shields.io/badge/React_18-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_5-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635BFF?logo=stripe&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)
![Lighthouse accessibility 100](https://img.shields.io/badge/accessibility-100-0B7A3E)

[Features](#features) · [Tech stack](#tech-stack) · [Run locally](#run-locally) · [Security](#security) · [Deployment](#deployment)

</div>

![Home page](docs/home.jpg)

| Menu with categories | Cart with "With your coffee" |
|---|---|
| ![Menu with category tabs](docs/menu.jpg) | ![Cart suggesting desserts](docs/cart.jpg) |

| Tracking several orders | Admin panel |
|---|---|
| ![Order tracker with a switcher between orders](docs/tracker.jpg) | ![Admin overview with revenue and top items](docs/admin.jpg) |

## Features

- 🛒 **Menu & cart** — coffee, iced drinks, desserts and bakery in category tabs, favourites, search by name or ingredient, cart saved between visits
- 🍰 **"With your coffee"** — the cart suggests a dessert when there is a drink but nothing sweet
- 🔁 **Repeat order** — one click puts the previous order back in the cart (current prices, only what is in stock)
- 🪧 **"Today's board"** — a felt letterboard in the hero shows the items the admin marked as hits, then the best rated
- 💳 **Online payment** — Stripe Checkout through a Supabase Edge Function, confirmed by a signed webhook; the site also asks Stripe directly, so a paid order shows as paid even if the webhook is late
- 📦 **Live order tracking** — the status updates by itself every 20 s with a progress bar, a toast and an optional browser notification (secret per-order token)
- 🧾 **Several orders at once** — a guest keeps up to 10 recent orders and switches between them in the tracker
- 🎁 **Loyalty & coupons** — bonus points and discount codes, both checked on the server
- ⭐ **Reviews with moderation** — new reviews appear after an admin approves them
- 📨 **Contact requests** — a separate form for catering and office orders
- 🔐 **Admin panel** — Supabase Auth login (role `admin`):
  - **Overview:** revenue today and for 7 days, average order, revenue by day, top items for 30 days
  - **Menu:** drinks, desserts, bakery and other items; one-click "in stock" and "hit" toggles
  - **Orders:** filter by status, search by order number or phone, auto-refresh with a new-order toast, cancel status
  - **Coupons:** create percent or fixed codes with an expiry date, switch them on and off
  - **Reviews and requests:** publish or hide reviews, read contact requests
- ♿ **Accessible** — keyboard navigation, native `<dialog>` modals, labelled fields, visible focus, reduced-motion support
- 🌗 **Light / dark theme**, mobile-first layout with a burger menu
- 📱 **PWA** — web manifest and a service worker that always serves the latest version

## Tech stack

| Layer | Technologies |
|---|---|
| Front end | React 18, Vite 5, CSS (design tokens), Unbounded + Onest fonts |
| Back end | Supabase (PostgreSQL, Row Level Security, Auth, Storage, Edge Functions) |
| Payments | Stripe Checkout + webhook |
| Hosting | Vercel (static site + Cron function) |

### Lighthouse (live site, mobile)

| Performance | Accessibility | Best practices | SEO |
|:---:|:---:|:---:|:---:|
| 91 | 100 | 100 | 100 |

The Supabase client, admin panel and quiz load as separate chunks, photos come in several sizes, and fonts do not block the first paint.

## Project structure

```
src/
  App.jsx            page composition and app state
  components/        Header, Hero, Menu, Cart/Checkout/Admin/Quiz dialogs, Toaster, …
  lib/api.js         every Supabase call in one place
  lib/validation.js  form rules (the database enforces the same limits)
  data/              fallback menu, café contacts, quiz
supabase/
  functions/         create-checkout-session, stripe-webhook
  migrations/        security hardening, menu categories
api/keepalive.js     daily Vercel Cron ping that keeps the free Supabase project awake
supabase-schema.sql  base schema
```

## Run locally

```bash
npm install
cp .env.example .env.local   # add your Supabase URL and anon key
npm run dev                  # http://localhost:3000
```

Without Supabase the site runs in demo mode with the built-in menu.
Café contacts (address, phone, hours) live in [`src/data/cafe.js`](src/data/cafe.js).

## Security

- Only the public Supabase **anon key** is used in the browser. Stripe keys and the service role key are stored as Edge Function secrets.
- All database access goes through supabase-js / RPC with parameters — no SQL is built from user input. React escapes all output; `dangerouslySetInnerHTML` is not used.
- Order totals are calculated **in the database** from `drinks` prices and the coupon (`create_order_v2`); the payment status is set by the server and the Stripe webhook only.
- Row Level Security: guests can create orders, reviews (unapproved) and contact requests, but cannot read other people's data, edit prices, list coupons or change loyalty points.
- The checkout function accepts requests only from the site's origin and only for the guest's own order.
- A paid status from the direct Stripe check is saved only when the Checkout session belongs to that order and its amount and currency match.

## Deployment

- **Front end:** every push to `main` is deployed by Vercel. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel project.
- **Database:** run `supabase-schema.sql`, then the migrations below in date order.
- **Payments:** see [STRIPE-SETUP.md](STRIPE-SETUP.md).

### Applying the database migration

The front end works both before and after the migration. Recommended order:

1. Deploy the new front end.
2. Make a database backup (Supabase Dashboard → Database → Backups).
3. Run [`supabase/migrations/20261229120000_security_hardening.sql`](supabase/migrations/20261229120000_security_hardening.sql) in the SQL Editor. It deletes no data; new constraints are `NOT VALID`, so existing rows are not rechecked.
4. Redeploy the Edge Functions (`supabase functions deploy create-checkout-session` and `supabase functions deploy stripe-webhook --no-verify-jwt`).
5. Run [`supabase/migrations/20261230120000_menu_categories.sql`](supabase/migrations/20261230120000_menu_categories.sql). It deletes no data. It adds menu categories (`dessert`, `bakery`, `other`), the `available` and `featured` columns, the `cancelled` order status, and five desserts and pastries if the menu has none. Run it **before** deploying a front end that saves those fields from the admin panel.

Payment setup is described in [STRIPE-SETUP.md](STRIPE-SETUP.md).

### Keeping Supabase awake

A free Supabase project is paused after a week without requests. [`vercel.json`](vercel.json) runs [`api/keepalive.js`](api/keepalive.js) once a day: it reads one row of `drinks` with the public anon key from the Vercel environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

## Author

Sergij — front-end, Android and automation developer. Open to freelance projects.
