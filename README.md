# ☕ Coffee Time — coffee shop website with online ordering

A full-featured coffee shop web app: menu, cart, online payment, order tracking, reviews and an admin panel.
Built with **React + Vite** on the front end and **Supabase + Stripe** on the back end.

🔗 **Live demo:** [coffeetime1-one.vercel.app](https://coffeetime1-one.vercel.app/)

![Home page](docs/home.jpg)

| Menu | Cart |
|---|---|
| ![Menu](docs/menu.jpg) | ![Cart](docs/cart.jpg) |

## Features

- 🛒 **Menu & cart** — drink catalog with categories, filters and a cart
- 💳 **Online payment** — Stripe Checkout through a Supabase Edge Function, confirmed by a webhook
- 📦 **Order tracking** — order status updates for the customer
- 🎁 **Loyalty & coupons** — bonus points and discount codes
- ⭐ **Reviews** — customers can leave feedback
- 🔐 **Admin panel** — login via Supabase Auth to manage drinks and orders
- 🌗 **Light / dark theme**, responsive layout
- 📱 **PWA** — installable, with a web manifest and service worker

## Tech stack

| Layer | Technologies |
|---|---|
| Front end | React 18, Vite 5, CSS |
| Back end | Supabase (PostgreSQL, Auth, Edge Functions) |
| Payments | Stripe Checkout + webhook |
| Hosting | Vercel |

Database tables: `drinks`, `orders`, `reviews`, `coupons`, `loyalty_accounts` (see [`supabase-schema.sql`](supabase-schema.sql)).

## Run locally

```bash
npm install
cp .env.example .env.local   # add your Supabase URL and anon key
npm run dev
```

Payment setup is described in [STRIPE-SETUP.md](STRIPE-SETUP.md).
Secret keys (Stripe, Supabase service role) are stored only as Edge Function secrets — never in the browser.

## Author

Sergij — front-end, Android and automation developer. Open to freelance projects.
