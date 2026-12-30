import { getSupabase, isSupabaseConfigured } from '../supabaseClient';

const db = () => getSupabase();

// Усі звернення до Supabase зібрані тут. supabase-js передає значення як параметри
// (PostgREST / RPC), тому рядки з форм ніколи не склеюються в SQL.

const FUNCTION_MISSING = 'PGRST202'; // PostgREST: такої RPC-функції немає
const COLUMN_OR_TABLE_MISSING = ['42P01', '42703', 'PGRST204', 'PGRST205'];

const isMissing = (error) => error && (error.code === FUNCTION_MISSING || COLUMN_OR_TABLE_MISSING.includes(error.code));

export { isSupabaseConfigured };

const normalizeDrink = (item) => ({
  ...item,
  price: Number(item.price),
  rating: Number(item.rating || 5),
  ingredients: Array.isArray(item.ingredients) ? item.ingredients : [],
  available: item.available !== false,
  featured: item.featured === true,
});

const DRINK_COLUMNS = 'id, title, description, ingredients, image, price, type, rating, created_at';

// Позиції меню (напої, десерти, випічка). Стовпці available і featured додає міграція
// 20261230120000_menu_categories.sql; поки її немає, читаємо меню без них.
export async function fetchDrinks() {
  if (!isSupabaseConfigured) return [];
  const read = async (columns) => (await db()).from('drinks').select(columns).order('created_at', { ascending: true });
  let { data, error } = await read(`${DRINK_COLUMNS}, available, featured`);
  if (isMissing(error)) ({ data, error } = await read(DRINK_COLUMNS));
  if (error) throw error;
  return (data || []).map(normalizeDrink);
}

export async function fetchApprovedReviews() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await (await db())
    .from('reviews')
    .select('id, name, rating, text, created_at')
    .eq('approved', true)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data || [];
}

export async function submitReview(review) {
  const { error } = await (await db()).from('reviews').insert(review);
  if (error) throw error;
}

export async function submitContactRequest(request) {
  const { error } = await (await db()).from('contact_requests').insert(request);
  if (error) throw error;
}

// Перевірка промокоду. Нова RPC check_coupon не розкриває список усіх кодів;
// якщо міграцію ще не застосовано, працюємо як раніше (читання таблиці coupons).
export async function checkCoupon(code) {
  const { data, error } = await (await db()).rpc('check_coupon', { p_code: code });
  if (!error) return Array.isArray(data) ? data[0] || null : data;
  if (!isMissing(error)) throw error;
  const legacy = await (await db()).from('coupons').select('code, discount_type, discount_value').eq('code', code).maybeSingle();
  if (legacy.error) throw legacy.error;
  return legacy.data;
}

// Створення замовлення.
// create_order_v2 сама рахує суму за цінами з таблиці drinks і промокодом, а статус оплати
// ставить сервер. Поки міграцію не застосовано, використовується стара create_order.
export async function createOrder({ customer, cart, couponCode, paymentMethod, clientTotal }) {
  const v2 = await (await db()).rpc('create_order_v2', {
    p_customer_name: customer.name.trim(),
    p_phone: customer.phone.trim(),
    p_address: customer.address.trim(),
    p_notes: customer.notes.trim() || null,
    p_items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
    p_coupon: couponCode || null,
    p_payment_method: paymentMethod,
  });
  if (!v2.error) return v2.data;
  if (!isMissing(v2.error)) throw v2.error;

  const legacy = await (await db()).rpc('create_order', {
    p_customer_name: customer.name.trim(),
    p_phone: customer.phone.trim(),
    p_address: customer.address.trim(),
    p_notes: customer.notes.trim() || null,
    p_items: cart.map(({ id, title, price, quantity }) => ({ id, title, price, quantity })),
    p_total: clientTotal,
    p_payment_method: paymentMethod,
    p_payment_status: paymentMethod === 'cash' ? 'unpaid' : 'pending',
  });
  if (legacy.error) throw legacy.error;
  return legacy.data;
}

export async function startCardCheckout(order) {
  const { data, error } = await (await db()).functions.invoke('create-checkout-session', {
    body: { orderId: order.id, token: order.public_token },
  });
  if (error || !data?.url) throw error || new Error('Сервіс оплати не повернув посилання.');
  return data.url;
}

// Перевірка оплати карткою напряму в Stripe (через Edge Function). Повертає свіжі status і payment_status.
export async function verifyPayment(order) {
  if (!isSupabaseConfigured || !order?.public_token) return null;
  const { data, error } = await (await db()).functions.invoke('create-checkout-session', {
    body: { orderId: order.id, token: order.public_token, action: 'verify' },
  });
  if (error || !data?.payment_status) return null;
  return data;
}

// Статус замовлення для гостя (за секретним токеном замовлення).
export async function fetchOrderStatus(order) {
  if (!isSupabaseConfigured || !order?.public_token) return null;
  const { data, error } = await (await db()).rpc('order_status', { p_order_id: order.id, p_token: order.public_token });
  if (error) {
    if (isMissing(error)) return null;
    throw error;
  }
  return Array.isArray(data) ? data[0] || null : data;
}

// ---------- адміністратор ----------

export const auth = {
  getSession: async () => (await db()).auth.getSession(),
  onChange: async (callback) => (await db()).auth.onAuthStateChange((_event, session) => callback(session)),
  signIn: async (credentials) => (await db()).auth.signInWithPassword(credentials),
  signOut: async () => (await db()).auth.signOut(),
};

export async function adminLoadDashboard() {
  const [orders, reviews, requests] = await Promise.all([
    (await db()).from('orders').select('*').order('created_at', { ascending: false }).limit(30),
    (await db()).from('reviews').select('*').order('created_at', { ascending: false }).limit(50),
    (await db()).from('contact_requests').select('*').order('created_at', { ascending: false }).limit(30),
  ]);
  if (orders.error) throw orders.error;
  if (reviews.error) throw reviews.error;
  return {
    orders: orders.data || [],
    reviews: reviews.data || [],
    requests: requests.error ? [] : requests.data || [],
  };
}

export async function adminSaveDrink(id, payload) {
  const query = id ? (await db()).from('drinks').update(payload).eq('id', id) : (await db()).from('drinks').insert(payload);
  const { data, error } = await query.select().single();
  if (error) throw error;
  return normalizeDrink(data);
}

export async function adminDeleteDrink(id) {
  const { error } = await (await db()).from('drinks').delete().eq('id', id);
  if (error) throw error;
}

// Замовлення за останні 30 днів для статистики (лише потрібні поля).
export async function adminLoadStats() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await (await db())
    .from('orders')
    .select('id, total, status, items, created_at')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data || [];
}

export async function adminLoadOrders({ status = 'all', search = '' } = {}) {
  let query = (await db()).from('orders').select('*').order('created_at', { ascending: false }).limit(50);
  if (status === 'active') query = query.in('status', ['new', 'preparing', 'ready', 'delivering']);
  else if (status !== 'all') query = query.eq('status', status);
  const digits = search.replace(/\D/g, '');
  if (/^#?\d{1,9}$/.test(search.trim()) && digits.length <= 6) query = query.eq('id', Number(digits));
  else if (digits.length >= 3) query = query.ilike('phone', `%${digits.split('').join('%')}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function adminLoadCoupons() {
  const { data, error } = await (await db())
    .from('coupons')
    .select('id, code, discount_type, discount_value, active, expires_at, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function adminSaveCoupon(payload) {
  const { data, error } = await (await db()).from('coupons').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function adminSetCouponActive(id, active) {
  const { error } = await (await db()).from('coupons').update({ active }).eq('id', id);
  if (error) throw error;
}

export async function adminUpdateOrderStatus(id, status) {
  const { error } = await (await db()).from('orders').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function adminModerateReview(id, approved) {
  const { error } = await (await db()).from('reviews').update({ approved }).eq('id', id);
  if (error) throw error;
}

const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageBytes = 3 * 1024 * 1024;

export async function adminUploadImage(file) {
  if (!allowedImageTypes.includes(file.type)) throw new Error('Підходять лише JPG, PNG або WebP.');
  if (file.size > maxImageBytes) throw new Error('Файл більший за 3 МБ.');
  const extension = file.type.split('/')[1].replace('jpeg', 'jpg');
  const path = `${crypto.randomUUID()}.${extension}`;
  const { error } = await (await db()).storage.from('drink-images').upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return (await db()).storage.from('drink-images').getPublicUrl(path).data.publicUrl;
}
