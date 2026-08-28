import Stripe from 'https://esm.sh/stripe@16.12.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { orderId } = await request.json();
    if (!orderId) throw new Error('orderId is required');

    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', { apiVersion: '2024-06-20' });
    const admin = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
    const { data: order, error } = await admin.from('orders').select('id, total, items').eq('id', orderId).single();
    if (error || !order) throw new Error('Order not found');

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'uah',
          product_data: { name: `Coffee Time order #${order.id}` },
          unit_amount: Math.round(Number(order.total) * 100),
        },
        quantity: 1,
      }],
      metadata: { order_id: String(order.id) },
      success_url: `${Deno.env.get('SITE_URL')}/?payment=success&order=${order.id}`,
      cancel_url: `${Deno.env.get('SITE_URL')}/?payment=cancelled&order=${order.id}`,
    });

    await admin.from('orders').update({ stripe_session_id: session.id, payment_status: 'pending' }).eq('id', order.id);
    return new Response(JSON.stringify({ url: session.url }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
