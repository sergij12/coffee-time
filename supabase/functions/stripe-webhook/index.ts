import Stripe from 'https://esm.sh/stripe@16.12.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const signature = request.headers.get('stripe-signature');
  const body = await request.text();
  const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', { apiVersion: '2024-06-20' });
  let event: Stripe.Event;

  try {
    event = await stripe.webhooks.constructEventAsync(body, signature || '', Deno.env.get('STRIPE_WEBHOOK_SECRET') || '');
  } catch (error) {
    console.error('Webhook signature verification failed', error);
    return new Response('Invalid signature', { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = Number(session.metadata?.order_id);
    if (Number.isInteger(orderId) && session.payment_status === 'paid') {
      const admin = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
      const { data: order } = await admin.from('orders').select('id, total, stripe_session_id').eq('id', orderId).single();

      // Позначаємо «оплачено», лише якщо сесія та сама і сума збігається із замовленням.
      const expected = order ? Math.round(Number(order.total) * 100) : -1;
      if (order && order.stripe_session_id === session.id && session.amount_total === expected && session.currency === 'uah') {
        await admin.from('orders').update({ payment_status: 'paid', status: 'preparing' }).eq('id', orderId);
      } else {
        console.error('Paid session does not match order', { orderId, session: session.id });
      }
    }
  }

  return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } });
});
