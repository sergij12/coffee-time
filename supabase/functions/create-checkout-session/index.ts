import Stripe from 'https://esm.sh/stripe@16.12.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Дозволені адреси сайту: SITE_URL і, за потреби, ALLOWED_ORIGINS (через кому, напр. для localhost).
const allowedOrigins = [Deno.env.get('SITE_URL'), ...(Deno.env.get('ALLOWED_ORIGINS') || '').split(',')]
  .map((value) => value?.trim().replace(/\/$/, ''))
  .filter(Boolean) as string[];

function corsHeaders(origin: string | null) {
  const allowed = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0] || '';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

const json = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (request) => {
  const origin = request.headers.get('origin');
  const headers = corsHeaders(origin);
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405, headers);
  if (origin && !allowedOrigins.includes(origin)) return json({ error: 'Origin not allowed' }, 403, headers);

  try {
    const { orderId, token, action } = await request.json();
    // Токен замовлення (public_token) знає лише той, хто його створив, тож чуже замовлення оплатити не вийде.
    if (!Number.isInteger(Number(orderId)) || typeof token !== 'string' || !uuidPattern.test(token)) {
      return json({ error: 'Invalid request' }, 400, headers);
    }

    const siteUrl = allowedOrigins[0];
    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', { apiVersion: '2024-06-20' });
    const admin = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');

    const { data: order, error } = await admin
      .from('orders')
      .select('id, total, status, payment_method, payment_status, stripe_session_id')
      .eq('id', Number(orderId))
      .eq('public_token', token)
      .single();
    if (error || !order) return json({ error: 'Order not found' }, 404, headers);

    // action: 'verify' — гість повернувся зі Stripe або чекає підтвердження. Питаємо Stripe напряму,
    // щоб статус оплати оновився, навіть якщо webhook не дійшов. Позначаємо «оплачено» лише тоді,
    // коли сесія належить цьому замовленню, оплачена і сума з валютою збігаються.
    if (action === 'verify') {
      const result = (fields: Record<string, unknown> = {}) =>
        json({ id: order.id, total: order.total, status: order.status, payment_status: order.payment_status, ...fields }, 200, headers);
      if (order.payment_status === 'paid' || order.payment_method !== 'card' || !order.stripe_session_id) return result();
      const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
      const expected = Math.round(Number(order.total) * 100);
      const paid = session.payment_status === 'paid'
        && session.metadata?.order_id === String(order.id)
        && session.amount_total === expected
        && session.currency === 'uah';
      if (!paid) return result();
      await admin.from('orders').update({ payment_status: 'paid' }).eq('id', order.id);
      await admin.from('orders').update({ status: 'preparing' }).eq('id', order.id).eq('status', 'new');
      return result({ payment_status: 'paid', status: order.status === 'new' ? 'preparing' : order.status });
    }
    if (order.payment_method !== 'card' || order.payment_status === 'paid') return json({ error: 'Order cannot be paid online' }, 409, headers);

    const amount = Math.round(Number(order.total) * 100);
    if (!(amount > 0)) return json({ error: 'Nothing to pay' }, 409, headers);

    // Повторне натискання не створює другу сесію, а повертає відкриту.
    if (order.stripe_session_id) {
      const existing = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
      if (existing.status === 'open' && existing.url) return json({ url: existing.url }, 200, headers);
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'uah',
          product_data: { name: `Coffee Time, замовлення #${order.id}` },
          unit_amount: amount,
        },
        quantity: 1,
      }],
      metadata: { order_id: String(order.id) },
      success_url: `${siteUrl}/?payment=success&order=${order.id}`,
      cancel_url: `${siteUrl}/?payment=cancelled&order=${order.id}`,
    });

    await admin.from('orders').update({ stripe_session_id: session.id, payment_status: 'pending' }).eq('id', order.id);
    return json({ url: session.url }, 200, headers);
  } catch (error) {
    console.error('create-checkout-session failed', error);
    // Внутрішні подробиці лишаються в логах Supabase, назовні — загальне повідомлення.
    return json({ error: 'Payment session could not be created' }, 500, headers);
  }
});
