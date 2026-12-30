import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import Perks from './components/Perks';
import OrderTracker from './components/OrderTracker';
import Menu from './components/Menu';
import About from './components/About';
import Reviews from './components/Reviews';
import Contacts from './components/Contacts';
import Footer from './components/Footer';
import CartDialog from './components/CartDialog';
import CheckoutDialog from './components/CheckoutDialog';
import { useToast } from './components/Toaster';
import { useLocalStorage } from './hooks/useLocalStorage';
import { fallbackMenu } from './data/menu';
import { cafe } from './data/cafe';
import { cartTotals, MAX_QUANTITY } from './lib/cart';
import * as api from './lib/api';

// Адмінка і квіз потрібні не всім, тому вантажаться окремо при першому відкритті.
const AdminDialog = lazy(() => import('./components/AdminDialog'));
const QuizDialog = lazy(() => import('./components/QuizDialog'));

const ORDER_POLL_MS = 20000;
const localCoupons = {
  COFFEE10: { code: 'COFFEE10', discount_type: 'percent', discount_value: 10 },
  WELCOME50: { code: 'WELCOME50', discount_type: 'fixed', discount_value: 50 },
};

function initialTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem('coffee-theme'));
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ігноруємо зіпсоване значення
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const notify = useToast();

  const [drinks, setDrinks] = useState([]);
  const [menuLoading, setMenuLoading] = useState(api.isSupabaseConfigured);
  const [reviews, setReviews] = useState([]);
  const [localReviews, setLocalReviews] = useLocalStorage('coffee-reviews', []);
  const [cart, setCart] = useLocalStorage('coffee-cart', []);
  const [favorites, setFavorites] = useLocalStorage('coffee-favorites', []);
  const [coupon, setCoupon] = useLocalStorage('coffee-coupon', null);
  const [currentOrder, setCurrentOrder] = useLocalStorage('coffee-current-order', null);
  const [loyaltyPoints, setLoyaltyPoints] = useLocalStorage('coffee-points', 0);
  const [theme, setTheme] = useState(initialTheme);
  const [session, setSession] = useState(null);
  const [dialog, setDialog] = useState(null); // 'cart' | 'checkout' | 'admin' | 'quiz'

  const isAdmin = session?.user?.app_metadata?.role === 'admin';
  // Якщо в базі є напої, показуємо тільки їх: тоді ціни в кошику збігаються з тими, що рахує сервер.
  const menu = drinks.length > 0 ? drinks : fallbackMenu;
  const totals = useMemo(() => cartTotals(cart, coupon), [cart, coupon]);
  const board = useMemo(() => [...menu].sort((a, b) => b.rating - a.rating).slice(0, 4), [menu]);
  const closeDialog = useCallback(() => setDialog(null), []);
  const [opened, setOpened] = useState({});
  useEffect(() => {
    if (dialog && !opened[dialog]) setOpened((current) => ({ ...current, [dialog]: true }));
  }, [dialog, opened]);

  // Тема
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('coffee-theme', JSON.stringify(theme));
  }, [theme]);

  // Дані з Supabase
  useEffect(() => {
    if (!api.isSupabaseConfigured) return undefined;
    let cancelled = false;
    // Не тримаємо гостя на скелетоні, якщо база відповідає повільно: через 1,5 с показуємо базове меню.
    const loadingTimer = window.setTimeout(() => setMenuLoading(false), 1500);

    api.fetchDrinks()
      .then((items) => { if (!cancelled) setDrinks(items); })
      // База недоступна: гостям достатньо базового меню, без тривожних повідомлень.
      .catch((error) => console.warn('Menu from Supabase is unavailable, using fallback menu.', error))
      .finally(() => { if (!cancelled) setMenuLoading(false); });

    api.fetchApprovedReviews()
      .then((items) => { if (!cancelled) setReviews(items); })
      .catch(() => {});

    let subscription = null;
    if (api.isSupabaseConfigured) {
      api.auth.getSession().then(({ data }) => { if (!cancelled) setSession(data.session); }).catch(() => {});
      api.auth.onChange(setSession).then(({ data }) => {
        subscription = data.subscription;
        if (cancelled) subscription.unsubscribe();
      }).catch(() => {});
    }
    return () => { cancelled = true; window.clearTimeout(loadingTimer); subscription?.unsubscribe(); };
  }, [notify]);

  // Повернення зі Stripe Checkout
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (!payment) return;
    if (payment === 'success') {
      setCart([]);
      setCoupon(null);
      notify('Оплату отримано. Дякуємо! Статус замовлення бачите на сторінці.', 'success');
    } else if (payment === 'cancelled') {
      notify('Оплату скасовано. Замовлення збережене, його можна оплатити при отриманні.', 'info');
    }
    window.history.replaceState({}, '', window.location.pathname + window.location.hash);
  }, [notify, setCart, setCoupon]);

  // Оновлення статусу замовлення гостя
  useEffect(() => {
    if (!currentOrder?.public_token) return undefined;
    let cancelled = false;
    const poll = async () => {
      try {
        const fresh = await api.fetchOrderStatus(currentOrder);
        if (!cancelled && fresh && (fresh.status !== currentOrder.status || fresh.payment_status !== currentOrder.payment_status)) {
          setCurrentOrder((current) => (current ? { ...current, ...fresh } : current));
        }
      } catch {
        // мережа впала: спробуємо наступного разу
      }
    };
    poll();
    const timer = window.setInterval(poll, ORDER_POLL_MS);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [currentOrder, setCurrentOrder]);

  // Кошик
  const addToCart = useCallback((item) => {
    if (!item) return;
    setCart((current) => {
      const existing = current.find((product) => product.id === item.id);
      if (existing) {
        return current.map((product) => (product.id === item.id ? { ...product, quantity: Math.min(MAX_QUANTITY, product.quantity + 1) } : product));
      }
      return [...current, { id: item.id, title: item.title, price: Number(item.price), quantity: 1 }];
    });
    notify(`${item.title} у кошику.`, 'success');
  }, [setCart, notify]);

  const changeQuantity = (id, delta) => {
    setCart((current) => current
      .map((item) => (item.id === id ? { ...item, quantity: Math.min(MAX_QUANTITY, item.quantity + delta) } : item))
      .filter((item) => item.quantity > 0));
  };

  const removeFromCart = (id) => setCart((current) => current.filter((item) => item.id !== id));

  // Ціни в кошику оновлюються, якщо меню з бази змінилось.
  useEffect(() => {
    if (!drinks.length) return;
    setCart((current) => {
      const next = current
        .map((item) => {
          const fresh = drinks.find((drink) => drink.id === item.id);
          return fresh ? { ...item, title: fresh.title, price: fresh.price } : null;
        })
        .filter(Boolean);
      return JSON.stringify(next) === JSON.stringify(current) ? current : next;
    });
  }, [drinks, setCart]);

  const toggleFavorite = (id) => setFavorites((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const applyCoupon = async (code) => {
    try {
      const found = api.isSupabaseConfigured ? await api.checkCoupon(code) : localCoupons[code];
      if (!found) {
        notify(`Промокод ${code} не знайдено або він уже не діє.`, 'error');
        return false;
      }
      setCoupon({ code, discount_type: found.discount_type, discount_value: Number(found.discount_value) });
      notify(`Промокод ${code} застосовано.`, 'success');
      return true;
    } catch {
      notify('Не вдалося перевірити промокод. Спробуйте ще раз.', 'error');
      return false;
    }
  };

  // Оформлення
  const placeOrder = async ({ customer, paymentMethod }) => {
    if (cart.length === 0) return { error: 'Кошик порожній.' };

    if (!api.isSupabaseConfigured) {
      setCurrentOrder({ id: `демо-${Date.now().toString().slice(-5)}`, status: 'new', total: totals.total, payment_status: 'unpaid' });
      setLoyaltyPoints((points) => points + Math.floor(totals.total));
      setCart([]);
      setCoupon(null);
      setDialog(null);
      notify('Демо-режим: замовлення збережене лише в браузері, бо база не підключена.', 'info');
      return { ok: true };
    }

    try {
      const order = await api.createOrder({ customer, cart, couponCode: coupon?.code, paymentMethod, clientTotal: totals.total });
      setCurrentOrder(order);
      if (paymentMethod === 'card') {
        const url = await api.startCardCheckout(order);
        window.location.assign(url);
        return { ok: true };
      }
      setLoyaltyPoints((points) => points + Math.floor(Number(order.total) || 0));
      setCart([]);
      setCoupon(null);
      setDialog(null);
      notify(`Замовлення #${order.id} прийняте. Ми зателефонуємо для підтвердження.`, 'success');
      return { ok: true };
    } catch (error) {
      console.error('Order failed', error);
      return { error: `Не вдалося оформити замовлення. Спробуйте ще раз або зателефонуйте нам: ${cafe.phone}.` };
    }
  };

  const submitReview = async (review) => {
    if (!api.isSupabaseConfigured) {
      setLocalReviews((current) => [{ ...review, id: `local-${Date.now()}` }, ...current].slice(0, 20));
      notify('Дякуємо! Демо-режим: відгук збережено лише в цьому браузері.', 'info');
      return true;
    }
    try {
      await api.submitReview(review);
      notify('Дякуємо! Відгук з’явиться після перевірки.', 'success');
      return true;
    } catch {
      notify('Не вдалося надіслати відгук. Спробуйте пізніше.', 'error');
      return false;
    }
  };

  const submitContact = async (request) => {
    if (!api.isSupabaseConfigured) {
      notify(`Онлайн-заявки зараз не приймаються. Зателефонуйте нам: ${cafe.phone}.`, 'error');
      return false;
    }
    try {
      await api.submitContactRequest(request);
      notify('Заявку надіслано. Ми передзвонимо протягом робочого дня.', 'success');
      return true;
    } catch {
      notify(`Не вдалося надіслати заявку. Зателефонуйте нам: ${cafe.phone}.`, 'error');
      return false;
    }
  };

  const shownReviews = api.isSupabaseConfigured ? reviews : localReviews;

  return (
    <>
      <Header
        cartCount={totals.count}
        onCartOpen={() => setDialog('cart')}
        onAdminOpen={() => setDialog('admin')}
        isAdmin={isAdmin}
        theme={theme}
        onThemeToggle={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
      />

      <main id="main">
        <Hero board={board} onQuizOpen={() => setDialog('quiz')} />
        <OrderTracker order={currentOrder} onDismiss={() => setCurrentOrder(null)} />
        <Menu items={menu} isLoading={menuLoading} favorites={favorites} onToggleFavorite={toggleFavorite} onAdd={addToCart} />
        <Perks loyaltyPoints={loyaltyPoints} onQuizOpen={() => setDialog('quiz')} />
        <About />
        <Reviews reviews={shownReviews} onSubmit={submitReview} />
        <Contacts onSubmit={submitContact} />
      </main>

      <Footer />

      <CartDialog
        open={dialog === 'cart'}
        onClose={closeDialog}
        cart={cart}
        totals={totals}
        coupon={coupon}
        onQuantity={changeQuantity}
        onRemove={removeFromCart}
        onApplyCoupon={applyCoupon}
        onClearCoupon={() => setCoupon(null)}
        onCheckout={() => setDialog('checkout')}
      />
      <CheckoutDialog open={dialog === 'checkout'} onClose={closeDialog} totals={totals} canPayByCard={api.isSupabaseConfigured} onSubmit={placeOrder} />
      <Suspense fallback={null}>
        {opened.admin && <AdminDialog open={dialog === 'admin'} onClose={closeDialog} session={session} isAdmin={isAdmin} drinks={drinks} onDrinksChange={setDrinks} notify={notify} />}
        {opened.quiz && <QuizDialog open={dialog === 'quiz'} onClose={closeDialog} menu={menu} onAdd={addToCart} />}
      </Suspense>
    </>
  );
}
