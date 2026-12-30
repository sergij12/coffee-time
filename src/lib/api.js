import { isSupabaseConfigured, supabase } from '../supabaseClient';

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
});

export async function fetchDrinks() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('drinks')
    .select('id, title, description, ingredients, image, price, type, rating, created_at')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []).map(normalizeDrink);
}

export async function fetchApprovedReviews() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('reviews')
    .select('id, name, rating, text, created_at')
    .eq('approved', true)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data || [];
}

export async function submitReview(review) {
  const { error } = await supabase.from('reviews').insert(review);
  if (error) throw error;
}

export async function submitContactRequest(request) {
  const { error } = await supabase.from('contact_requests').insert(request);
  if (error) throw error;
}

// Перевірка промокоду. Нова RPC check_coupon не розкриває список усіх кодів;
// якщо міграцію ще не застосовано, працюємо як раніше (читання таблиці coupons).
export async function checkCoupon(code) {
  const { data, error } = await supabase.rpc('check_coupon', { p_code: code });
  if (!error) return Array.isArray(data) ? data[0] || null : data;
  if (!isMissing(error)) throw error;
  const legacy = await supabase.from('coupons').select('code, discount_type, discount_value').eq('code', code).maybeSingle();
  if (legacy.error) throw legacy.error;
  return legacy.data;
}

// Створення замовлення.
// create_order_v2 сама рахує суму за цінами з таблиці drinks і промокодом, а статус оплати
// ставить сервер. Поки міграцію не застосовано, використовується стара create_order.
export async function createOrder({ customer, cart, couponCode, paymentMethod, clientTotal }) {
  const v2 = await supabase.rpc('create_order_v2', {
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

  const legacy = await supabase.rpc('create_order', {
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
  const { data, error } = await supabase.functions.invoke('create-checkout-session', {
    body: { orderId: order.id, token: order.public_token },
  });
  if (error || !data?.url) throw error || new Error('Сервіс оплати не повернув посилання.');
  return data.url;
}

// Статус замовлення для гостя (за секретним токеном замовлення).
export async function fetchOrderStatus(order) {
  if (!isSupabaseConfigured || !order?.public_token) return null;
  const { data, error } = await supabase.rpc('order_status', { p_order_id: order.id, p_token: order.public_token });
  if (error) {
    if (isMissing(error)) return null;
    throw error;
  }
  return Array.isArray(data) ? data[0] || null : data;
}

// ---------- адміністратор ----------

export const auth = {
  getSession: () => supabase.auth.getSession(),
  onChange: (callback) => supabase.auth.onAuthStateChange((_event, session) => callback(session)),
  signIn: (credentials) => supabase.auth.signInWithPassword(credentials),
  signOut: () => supabase.auth.signOut(),
};

export async function adminLoadDashboard() {
  const [orders, reviews, requests] = await Promise.all([
    supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(30),
    supabase.from('reviews').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('contact_requests').select('*').order('created_at', { ascending: false }).limit(30),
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
  const query = id ? supabase.from('drinks').update(payload).eq('id', id) : supabase.from('drinks').insert(payload);
  const { data, error } = await query.select().single();
  if (error) throw error;
  return normalizeDrink(data);
}

export async function adminDeleteDrink(id) {
  const { error } = await supabase.from('drinks').delete().eq('id', id);
  if (error) throw error;
}

export async function adminUpdateOrderStatus(id, status) {
  const { error } = await supabase.from('orders').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function adminModerateReview(id, approved) {
  const { error } = await supabase.from('reviews').update({ approved }).eq('id', id);
  if (error) throw error;
}

const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageBytes = 3 * 1024 * 1024;

export async function adminUploadImage(file) {
  if (!allowedImageTypes.includes(file.type)) throw new Error('Підходять лише JPG, PNG або WebP.');
  if (file.size > maxImageBytes) throw new Error('Файл більший за 3 МБ.');
  const extension = file.type.split('/')[1].replace('jpeg', 'jpg');
  const path = `${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from('drink-images').upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from('drink-images').getPublicUrl(path).data.publicUrl;
}
