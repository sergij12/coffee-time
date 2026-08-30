import { useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const fallbackCoffee = [
  {
    id: 1,
    title: 'Espresso',
    description: 'Насичений і глибокий смак для справжніх цінителів.',
    ingredients: ['арабіка', 'кара', 'золото'],
    image: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?w=900',
    price: 45,
    type: 'hot',
    rating: 4.9,
  },
  {
    id: 2,
    title: 'Cappuccino',
    description: 'Молочна пінка, кремовий смак і легка карамельна нотка.',
    ingredients: ['молоко', 'кава', 'карамель'],
    image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900',
    price: 65,
    type: 'hot',
    rating: 4.8,
  },
  {
    id: 3,
    title: 'Latte',
    description: 'Нежний вершковий напій для повільних ранків.',
    ingredients: ['молоко', 'кава', 'ваніль'],
    image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=900',
    price: 70,
    type: 'hot',
    rating: 4.9,
  },
  {
    id: 4,
    title: 'Iced Mocha',
    description: 'Крижаний напій з шоколадною ноткою і ледь кислим відтінком.',
    ingredients: ['молоко', 'шоколад', 'кава'],
    image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=900',
    price: 75,
    type: 'iced',
    rating: 4.7,
  },
  {
    id: 5,
    title: 'Cold Brew',
    description: 'Плавна міцність і більш м’який кислий баланс.',
    ingredients: ['кава', 'льод', 'цукор'],
    image: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=900',
    price: 80,
    type: 'iced',
    rating: 4.9,
  },
];

const formatPrice = (value) => `${value} грн`;

export default function App() {
  const [coffeeList, setCoffeeList] = useState(fallbackCoffee);
  const [customCoffee, setCustomCoffee] = useState(() => JSON.parse(localStorage.getItem('coffee-custom') || '[]'));
  const [deletedCoffee, setDeletedCoffee] = useState(() => JSON.parse(localStorage.getItem('coffee-deleted') || '[]'));
  const [reviews, setReviews] = useState(() => JSON.parse(localStorage.getItem('coffee-reviews') || '[]'));
  const [favorites, setFavorites] = useState(() => JSON.parse(localStorage.getItem('coffee-favorites') || '[]'));
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [theme, setTheme] = useState('light');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminSession, setAdminSession] = useState(null);
  const [adminLogin, setAdminLogin] = useState({ email: '', password: '' });
  const [isLoading, setIsLoading] = useState(true);
  const [orderForm, setOrderForm] = useState({ name: '', phone: '', address: '', notes: '' });
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [reviewForm, setReviewForm] = useState({ name: '', rating: 5, text: '' });
  const [drinkForm, setDrinkForm] = useState({ title: '', price: '', type: 'hot', image: '', description: '', ingredients: '' });
  const [editingDrinkId, setEditingDrinkId] = useState(null);
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState({ strength: '', temperature: '', taste: '' });
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [activeCoupon, setActiveCoupon] = useState('');
  const [availableCoupons, setAvailableCoupons] = useState([
    { code: 'COFFEE10', discount_type: 'percent', discount_value: 10 },
    { code: 'WELCOME50', discount_type: 'fixed', discount_value: 50 },
  ]);
  const [currentOrder, setCurrentOrder] = useState(() => JSON.parse(localStorage.getItem('coffee-current-order') || 'null'));
  const [loyaltyPoints, setLoyaltyPoints] = useState(() => Number(localStorage.getItem('coffee-points') || 0));
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [adminReviews, setAdminReviews] = useState([]);
  const isAdmin = adminSession?.user?.app_metadata?.role === 'admin';
  const orderStatuses = ['new', 'preparing', 'ready', 'delivering', 'completed'];
  const orderStatusLabels = { new: 'Нове', preparing: 'Готується', ready: 'Готове', delivering: 'Доставляється', completed: 'Виконано' };

  useEffect(() => {
    const fetchCoffee = async () => {
      try {
        const hotResponse = await fetch('https://api.sampleapis.com/coffee/hot');
        const icedResponse = await fetch('https://api.sampleapis.com/coffee/iced');

        if (hotResponse.ok && icedResponse.ok) {
          const hot = await hotResponse.json();
          const iced = await icedResponse.json();

          const formatted = [...hot, ...iced].slice(0, 12).map((item, index) => ({
            id: item.id || index + 1,
            title: item.title || item.name || `Coffee ${index + 1}`,
            description: item.description || 'Сучасний кавовий напій від Coffee Time.',
            ingredients: item.ingredients || ['кава', 'молоко'],
            image: item.image || fallbackCoffee[index % fallbackCoffee.length].image,
            price: item.price || 60 + index * 7,
            type: index % 2 === 0 ? 'hot' : 'iced',
            rating: item.rating || 4.8,
          }));

          if (formatted.length > 0) {
            setCoffeeList(formatted);
          }
        }
      } catch (error) {
        console.error('Fetch failed, using fallback data.', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCoffee();
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    supabase.auth.getSession().then(({ data }) => setAdminSession(data.session));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => setAdminSession(session));

    const loadSupabaseData = async () => {
      const [{ data: drinks, error: drinksError }, { data: cloudReviews, error: reviewsError }] = await Promise.all([
        supabase.from('drinks').select('*').order('created_at', { ascending: false }),
        supabase.from('reviews').select('*').order('created_at', { ascending: false }),
      ]);

      if (!drinksError && drinks?.length) {
        setCustomCoffee(drinks.map((item) => ({ ...item, ingredients: item.ingredients || [], image: item.image || fallbackCoffee[0].image })));
      }
      if (!reviewsError && cloudReviews) setReviews(cloudReviews);
    };

    loadSupabaseData().catch((error) => console.error('Supabase data load failed.', error));
    return () => authListener.subscription.unsubscribe();
  }, []);

  const allCoffee = useMemo(() => {
    return [...coffeeList, ...customCoffee].filter((item) => !deletedCoffee.includes(item.id));
  }, [coffeeList, customCoffee, deletedCoffee]);

  const visibleCoffee = useMemo(() => {
    return allCoffee.filter((item) => {
      const matchesFilter = filter === 'all' ? true : filter === 'favorites' ? favorites.includes(item.id) : item.type === filter;
      const matchesSearch = item.title.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [allCoffee, filter, search, favorites]);

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const selectedCoupon = availableCoupons.find((item) => item.code === activeCoupon);
  const couponDiscount = selectedCoupon?.discount_type === 'percent'
    ? totalPrice * Number(selectedCoupon.discount_value) / 100
    : Number(selectedCoupon?.discount_value || 0);
  const discountedTotal = Math.max(0, totalPrice - couponDiscount);
  const featuredCoffee = allCoffee[0];

  useEffect(() => localStorage.setItem('coffee-custom', JSON.stringify(customCoffee)), [customCoffee]);
  useEffect(() => localStorage.setItem('coffee-deleted', JSON.stringify(deletedCoffee)), [deletedCoffee]);
  useEffect(() => localStorage.setItem('coffee-reviews', JSON.stringify(reviews)), [reviews]);
  useEffect(() => localStorage.setItem('coffee-favorites', JSON.stringify(favorites)), [favorites]);
  useEffect(() => localStorage.setItem('coffee-points', String(loyaltyPoints)), [loyaltyPoints]);
  useEffect(() => localStorage.setItem('coffee-current-order', JSON.stringify(currentOrder)), [currentOrder]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.from('coupons').select('*').then(({ data }) => setAvailableCoupons(data || []));
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !currentOrder?.id) return;
    const channel = supabase.channel(`order-${currentOrder.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${currentOrder.id}` }, ({ new: updatedOrder }) => setCurrentOrder(updatedOrder))
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [currentOrder?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured || !isAdmin) return;
    const loadOrders = async () => {
      setOrdersLoading(true);
      const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(30);
      if (!error) setOrders(data || []);
      setOrdersLoading(false);
    };
    loadOrders();
  }, [isAdmin]);

  useEffect(() => {
    if (!isSupabaseConfigured || !isAdmin) return;
    supabase.from('reviews').select('*').order('created_at', { ascending: false }).then(({ data }) => setAdminReviews(data || []));
  }, [isAdmin]);

  const addToCart = (item) => {
    setCart((current) => {
      const exists = current.find((product) => product.id === item.id);
      if (exists) {
        return current.map((product) =>
          product.id === item.id ? { ...product, quantity: product.quantity + 1 } : product
        );
      }
      return [...current, { ...item, quantity: 1 }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (id) => {
    setCart((current) => current.filter((item) => item.id !== id));
  };

  const updateQuantity = (id, delta) => {
    setCart((current) =>
      current
        .map((item) =>
          item.id === id ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const toggleFavorite = (id) => {
    setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const handleAddDrink = async (event) => {
    event.preventDefault();
    if (!isAdmin) return;
    if (!drinkForm.title || !drinkForm.price || !drinkForm.description) return;
    const newDrink = {
      id: `custom-${Date.now()}`,
      title: drinkForm.title,
      price: Number(drinkForm.price),
      type: drinkForm.type,
      description: drinkForm.description,
      image: drinkForm.image || fallbackCoffee[0].image,
      ingredients: drinkForm.ingredients.split(',').map((item) => item.trim()).filter(Boolean),
      rating: 5,
    };
    if (editingDrinkId) {
      const { id: _localId, ...drinkPayload } = newDrink;
      if (isSupabaseConfigured) {
        const { data, error } = await supabase.from('drinks').update(drinkPayload).eq('id', editingDrinkId).select().single();
        if (error) {
          alert('Не вдалося оновити напій.');
          return;
        }
        setCustomCoffee((current) => current.map((item) => item.id === editingDrinkId ? data : item));
      } else {
        setCustomCoffee((current) => current.map((item) => item.id === editingDrinkId ? { ...newDrink, id: editingDrinkId } : item));
      }
    } else if (isSupabaseConfigured) {
      const { id: _localId, ...drinkPayload } = newDrink;
      const { data, error } = await supabase.from('drinks').insert(drinkPayload).select().single();
      if (error) {
        alert('Не вдалося додати напій у Supabase. Перевірте SQL-схему.');
        return;
      }
      setCustomCoffee((current) => [...current, data]);
    } else {
      setCustomCoffee((current) => [...current, newDrink]);
    }
    setDrinkForm({ title: '', price: '', type: 'hot', image: '', description: '', ingredients: '' });
    setEditingDrinkId(null);
  };

  const startEditingDrink = (item) => {
    setEditingDrinkId(item.id);
    setDrinkForm({ title: item.title, price: item.price, type: item.type, image: item.image || '', description: item.description, ingredients: (item.ingredients || []).join(', ') });
  };

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    const { data, error } = await supabase.auth.signInWithPassword(adminLogin);
    if (error) alert('Не вдалося увійти. Перевірте email і пароль.');
    else if (data.session?.user?.app_metadata?.role !== 'admin') {
      await supabase.auth.signOut();
      alert('Цей користувач не має ролі адміністратора.');
    }
    else setAdminLogin({ email: '', password: '' });
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !isAdmin) return;
    if (!isSupabaseConfigured) {
      const reader = new FileReader();
      reader.onload = () => setDrinkForm((current) => ({ ...current, image: reader.result }));
      reader.readAsDataURL(file);
      return;
    }
    const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '-')}`;
    const { error } = await supabase.storage.from('drink-images').upload(path, file, { upsert: false });
    if (error) {
      alert('Не вдалося завантажити зображення.');
      return;
    }
    const { data } = supabase.storage.from('drink-images').getPublicUrl(path);
    setDrinkForm((current) => ({ ...current, image: data.publicUrl }));
  };

  const deleteDrink = async (id) => {
    if (!isAdmin) return;
    if (isSupabaseConfigured && typeof id === 'number') {
      const { error } = await supabase.from('drinks').delete().eq('id', id);
      if (error) {
        alert('Не вдалося видалити напій із Supabase.');
        return;
      }
    }
    setCustomCoffee((current) => current.filter((item) => item.id !== id));
    setDeletedCoffee((current) => current.includes(id) ? current : [...current, id]);
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!reviewForm.name || !reviewForm.text) return;
    const review = { ...reviewForm, rating: Number(reviewForm.rating) };
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('reviews').insert(review).select().single();
      if (error) {
        alert('Не вдалося опублікувати відгук.');
        return;
      }
      setAdminReviews((current) => [data, ...current]);
    } else {
      setReviews((current) => [{ ...review, id: Date.now() }, ...current]);
    }
    setReviewForm({ name: '', rating: 5, text: '' });
  };

  const handleCheckout = async (event) => {
    event.preventDefault();
    if (paymentProcessing) return;
    setPaymentError('');

    if (!orderForm.name || !orderForm.phone || !orderForm.address) {
      alert('Будь ласка, заповніть усі поля оформлення.');
      return;
    }

    if (paymentMethod === 'card' && !isSupabaseConfigured) {
      setPaymentError('Для оплати карткою потрібно налаштувати Supabase Edge Function і Stripe.');
      return;
    }

    setPaymentProcessing(true);
    try {
      if (isSupabaseConfigured) {
        const { data: savedOrder, error } = await supabase.rpc('create_order', {
          p_customer_name: orderForm.name,
          p_phone: orderForm.phone,
          p_address: orderForm.address,
          p_notes: orderForm.notes,
          p_items: cart,
          p_total: discountedTotal,
          p_payment_method: paymentMethod,
          p_payment_status: paymentMethod === 'cash' ? 'unpaid' : 'pending',
        });
        if (error) {
          setPaymentError(`Не вдалося створити замовлення: ${error.message}`);
          return;
        }
        setCurrentOrder(savedOrder);
        if (paymentMethod === 'card') {
          try {
            const { data: checkout, error: checkoutError } = await supabase.functions.invoke('create-checkout-session', {
              body: { orderId: savedOrder.id, amount: discountedTotal },
            });
            if (checkoutError || !checkout?.url) {
              const errorText = checkoutError?.message || 'Edge Function не повернула посилання на оплату.';
              setPaymentError(`Stripe не запустився: ${errorText}. Перевірте, що create-checkout-session задеплоєна в Supabase і має STRIPE_SECRET_KEY та SITE_URL.`);
              return;
            }
            window.location.assign(checkout.url);
            return;
          } catch (error) {
            setPaymentError(`Не вдалося підключити Stripe: ${error.message}`);
            return;
          }
        }
      }

      alert(`Замовлення оформлене! Дякуємо, ${orderForm.name}.`);
      if (!isSupabaseConfigured) setCurrentOrder({ id: `local-${Date.now()}`, status: 'new', total: discountedTotal });
      setCart([]);
      setLoyaltyPoints((points) => points + Math.floor(discountedTotal));
      setActiveCoupon('');
      setPaymentMethod('cash');
      setOrderForm({ name: '', phone: '', address: '', notes: '' });
      setIsCheckoutOpen(false);
    } finally {
      setPaymentProcessing(false);
    }
  };

  const applyCoupon = () => {
    const normalized = coupon.trim().toUpperCase();
    if (availableCoupons.some((item) => item.code === normalized)) setActiveCoupon(normalized);
    else alert('Промокод не знайдено. Спробуйте COFFEE10.');
  };

  const quizQuestions = [
    { key: 'strength', title: 'Яку міцність обираєте?', options: [['soft', 'М’яку'], ['strong', 'Насичену']] },
    { key: 'temperature', title: 'Гаряча чи холодна?', options: [['hot', 'Гарячу'], ['iced', 'Холодну']] },
    { key: 'taste', title: 'Який настрій смаку?', options: [['sweet', 'Солодкий'], ['classic', 'Класичний']] },
  ];

  const getQuizRecommendation = () => allCoffee.find((item) => (quizAnswers.temperature === item.type) && (quizAnswers.strength === 'soft' ? item.title.toLowerCase().includes('latte') : true)) || allCoffee[0];

  const updateOrderStatus = async (id, status) => {
    const { error } = await supabase.from('orders').update({ status }).eq('id', id);
    if (error) {
      alert('Не вдалося оновити статус замовлення.');
      return;
    }
    setOrders((current) => current.map((order) => order.id === id ? { ...order, status } : order));
  };

  const moderateReview = async (id, approved) => {
    const { error } = await supabase.from('reviews').update({ approved }).eq('id', id);
    if (error) {
      alert('Не вдалося оновити відгук.');
      return;
    }
    setAdminReviews((current) => current.map((review) => review.id === id ? { ...review, approved } : review));
    if (!approved) setReviews((current) => current.filter((review) => review.id !== id));
    if (approved) setReviews((current) => current.some((review) => review.id === id) ? current : [adminReviews.find((review) => review.id === id), ...current]);
  };

  return (
    <div className={theme === 'dark' ? 'theme-dark' : ''}>
      <header className="topbar">
        <div className="logo">Coffee Time</div>

        <nav className="nav">
          <a href="#home">Головна</a>
          <a href="#menu">Меню</a>
          <a href="#about">Про нас</a>
          <a href="#reviews">Відгуки</a>
          <a href="#contacts">Контакти</a>
        </nav>

        <div className="toolbar">
          <button
            type="button"
            className="icon-button"
            onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? '☾' : '☀'}
          </button>
          <button type="button" className={`admin-button ${isAdmin ? 'is-authenticated' : ''}`} onClick={() => setIsAdminOpen(true)}>
            <span className="admin-button-icon">♙</span>{isAdmin ? 'Панель' : 'Адмін'}
          </button>
          <button type="button" className="cart-button" onClick={() => setIsCartOpen(true)}>
            Корзина <span>{totalItems}</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-overlay" />
          <div className="hero-content">
            <span className="eyebrow">Натхнення в кожній чашці</span>
            <h1>Сучасна кава для вашого ритуалу</h1>
            <p>Свіже обсмажене зерно, шедевральні напої та атмосфера для справжніх моментів.</p>
            <div className="hero-actions">
              <button className="primary-btn" onClick={() => document.getElementById('menu').scrollIntoView({ behavior: 'smooth' })}>Замовити зараз</button>
              <a href="#menu" className="secondary-btn">Переглянути меню</a>
            </div>
          </div>
        </section>

        <section className="stats">
          <div className="stat-card"><strong>12+</strong><span>років досвіду</span></div>
          <div className="stat-card"><strong>4.9/5</strong><span>середній рейтинг</span></div>
          <div className="stat-card"><strong>1200+</strong><span>чашок щотижня</span></div>
        </section>

        <section className="promo">
          <div>
            <span>Сезонна пропозиція</span>
            <h2>Кавовий сет “Люкс”</h2>
            <p>2 напої + 1 десерт + 10% знижки для вечірніх зустрічей і робочих перерв.</p>
            <button className="primary-btn" onClick={() => addToCart(featuredCoffee)}>Замовити сет</button>
          </div>
          <div className="promo-visual">
            <div className="cup" />
          </div>
        </section>

        <section className="experience-grid">
          <div className="experience-card quiz-card">
            <span className="eyebrow-dark">Персональний смак</span>
            <h2>Не знаєте, що обрати?</h2>
            <p>Відповідайте на три питання, і ми підберемо вашу ідеальну чашку.</p>
            <button className="primary-btn" onClick={() => { setQuizStep(0); setIsQuizOpen(true); }}>Підібрати каву</button>
          </div>
          <div className="experience-card loyalty-card">
            <span className="eyebrow-dark">Coffee Club</span>
            <strong>{loyaltyPoints} балів</strong>
            <p>1 бал за кожну гривню. Збирайте бали з кожним замовленням.</p>
            <div className="loyalty-track"><span style={{ width: `${Math.min(100, loyaltyPoints % 100)}%` }} /></div>
            <small>{100 - (loyaltyPoints % 100)} балів до наступної нагороди</small>
          </div>
          <div className="experience-card qr-card">
            <span className="eyebrow-dark">Для кав’ярні</span>
            <h2>Меню завжди під рукою</h2>
            <p>Розмістіть QR-код на столику, щоб гості відкрили меню зі смартфона.</p>
            <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(window.location.origin)}`} alt="QR-код меню Coffee Time" />
          </div>
        </section>

        {currentOrder && <section className="order-tracker">
          <div><span className="eyebrow-dark">Ваше замовлення #{currentOrder.id}</span><h2>Статус: {orderStatusLabels[currentOrder.status] || 'Нове'}</h2><p>Ми оновлюємо статус, щойно бариста бере замовлення в роботу.</p></div>
          <div className="tracker-steps">{orderStatuses.map((status, index) => <div className={orderStatuses.indexOf(currentOrder.status) >= index ? 'tracker-step active' : 'tracker-step'} key={status}><span>{index + 1}</span><small>{orderStatusLabels[status]}</small></div>)}</div>
        </section>}

        <section className="menu-section" id="menu">
          <div className="section-heading">
            <span>Меню</span>
            <h2>Кавові напої для кожного настрою</h2>
          </div>

          <div className="filters">
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Усі</button>
            <button className={filter === 'hot' ? 'active' : ''} onClick={() => setFilter('hot')}>Гарячі</button>
            <button className={filter === 'iced' ? 'active' : ''} onClick={() => setFilter('iced')}>Холодні</button>
            <button className={filter === 'favorites' ? 'active' : ''} onClick={() => setFilter('favorites')}>Улюблені</button>
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Пошук напою..."
            />
          </div>

          {isLoading ? (
            <div className="loader">Завантаження меню...</div>
          ) : (
            <div className="product-grid">
              {visibleCoffee.map((item) => (
                <article className="product-card" key={item.id}>
                  <div className="product-image-wrap">
                    <img src={item.image} alt={item.title} />
                    <button type="button" className={`favorite-button ${favorites.includes(item.id) ? 'selected' : ''}`} onClick={() => toggleFavorite(item.id)} aria-label="Додати до улюблених">
                      {favorites.includes(item.id) ? '♥' : '♡'}
                    </button>
                  </div>
                  <div className="product-info">
                    <div className="title-row">
                      <h3>{item.title}</h3>
                      <span>★ {item.rating}</span>
                    </div>
                    <p>{item.description}</p>
                    <div className="ingredients">
                      {item.ingredients.slice(0, 3).map((ingredient) => (
                        <span key={ingredient}>{ingredient}</span>
                      ))}
                    </div>
                    <div className="card-footer">
                      <strong>{formatPrice(item.price)}</strong>
                      <button type="button" className="primary-btn" onClick={() => addToCart(item)}>
                        Додати
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="about" id="about">
          <div className="section-heading">
            <span>Про нас</span>
            <h2>Смак, якість і атмосфера</h2>
          </div>
          <div className="about-grid">
            <div>
              <p>
                Coffee Time — це місце, де поєднуються якісна кава, інноваційні рецепти та затишна атмосфера.
                Ми працюємо з ретельно відбраними зернами і створюємо напої, які радують з першого ковтка.
              </p>
              <ul className="check-list">
                <li>Власна обсмажка зерна</li>
                <li>Швидка доставка до дому</li>
                <li>Комфортний простір для роботи та відпочинку</li>
              </ul>
            </div>
            <img src="https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=1200" alt="Coffee Time interior" />
          </div>
        </section>

        <section className="reviews" id="reviews">
          <div className="section-heading">
            <span>Відгуки</span>
            <h2>Що говорять наші гості</h2>
          </div>
          <div className="review-grid">
            {[...reviews, ...[
              { text: 'Найкраща кава у місті', name: 'Гість 1', rating: 5 },
              { text: 'Завжди приємний персонал і чудова атмосфера', name: 'Гість 2', rating: 5 },
              { text: 'Кожен напій виглядає і смакує професійно', name: 'Гість 3', rating: 5 },
            ]].map((review, index) => (
              <blockquote key={review.id || review.text} className="review-card">
                <span>{'★'.repeat(Number(review.rating))}{'☆'.repeat(5 - Number(review.rating))}</span>
                <p>{review.text}</p>
                <small>{review.name || `Гість ${index + 1}`}</small>
              </blockquote>
            ))}
          </div>
          <form className="review-form" onSubmit={handleReviewSubmit}>
            <h3>Залишити свій відгук</h3>
            <div className="review-form-row">
              <input value={reviewForm.name} onChange={(e) => setReviewForm({ ...reviewForm, name: e.target.value })} placeholder="Ваше ім’я" required />
              <select value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: e.target.value })} aria-label="Оцінка">
                <option value="5">★★★★★</option><option value="4">★★★★☆</option><option value="3">★★★☆☆</option><option value="2">★★☆☆☆</option><option value="1">★☆☆☆☆</option>
              </select>
            </div>
            <textarea value={reviewForm.text} onChange={(e) => setReviewForm({ ...reviewForm, text: e.target.value })} placeholder="Що вам сподобалось?" required />
            <button type="submit" className="primary-btn">Опублікувати відгук</button>
          </form>
        </section>

        <section className="contacts" id="contacts">
          <div className="section-heading">
            <span>Контакти</span>
            <h2>Залиште заявку</h2>
          </div>
          <form className="contact-form" onSubmit={handleCheckout}>
            <input value={orderForm.name} onChange={(e) => setOrderForm({ ...orderForm, name: e.target.value })} placeholder="Ваше ім'я" />
            <input value={orderForm.phone} onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })} placeholder="Телефон" />
            <textarea value={orderForm.address} onChange={(e) => setOrderForm({ ...orderForm, address: e.target.value })} placeholder="Адреса або коментар" />
            <button type="submit" className="primary-btn">Відправити</button>
          </form>
        </section>
      </main>

      <footer className="footer">
        <p>© 2026 Coffee Time</p>
      </footer>

      {isCartOpen && (
        <div className="modal-backdrop" onClick={() => setIsCartOpen(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>Кошик</h3>
              <button type="button" onClick={() => setIsCartOpen(false)}>✕</button>
            </div>

            {cart.length === 0 ? (
              <p className="empty-state">Кошик порожній</p>
            ) : (
              <div className="cart-list">
                {cart.map((item) => (
                  <div key={item.id} className="cart-item">
                    <div>
                      <strong>{item.title}</strong>
                      <small>{formatPrice(item.price)} / шт.</small>
                    </div>
                    <div className="quantity-controls">
                      <button type="button" onClick={() => updateQuantity(item.id, -1)}>-</button>
                      <span>{item.quantity}</span>
                      <button type="button" onClick={() => updateQuantity(item.id, 1)}>+</button>
                    </div>
                    <button type="button" className="remove-btn" onClick={() => removeFromCart(item.id)}>Видалити</button>
                  </div>
                ))}
              </div>
            )}

            <div className="cart-total">
              <span>Разом: {activeCoupon && <small className="coupon-active">{activeCoupon}</small>}</span>
              <strong>{formatPrice(discountedTotal)}</strong>
            </div>

            <div className="coupon-row"><input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Промокод" /><button type="button" onClick={applyCoupon}>Застосувати</button></div>

            <button
              type="button"
              className="primary-btn full-width"
              onClick={() => {
                if (cart.length > 0) {
                  setIsCartOpen(false);
                  setIsCheckoutOpen(true);
                }
              }}
            >
              Оформити замовлення
            </button>
          </div>
        </div>
      )}

      {isCheckoutOpen && (
        <div className="modal-backdrop" onClick={() => setIsCheckoutOpen(false)}>
          <div className="modal checkout-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>Оформлення замовлення</h3>
              <button type="button" onClick={() => setIsCheckoutOpen(false)}>✕</button>
            </div>

            <form className="checkout-form" onSubmit={handleCheckout}>
              <input value={orderForm.name} onChange={(e) => setOrderForm({ ...orderForm, name: e.target.value })} placeholder="Ваше ім'я" />
              <input value={orderForm.phone} onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })} placeholder="Телефон" />
              <input value={orderForm.address} onChange={(e) => setOrderForm({ ...orderForm, address: e.target.value })} placeholder="Адреса доставки" />
              <textarea value={orderForm.notes} onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })} placeholder="Коментар до замовлення" />
              <div className="payment-options">
                <label className={paymentMethod === 'cash' ? 'selected' : ''}><input type="radio" name="payment" value="cash" checked={paymentMethod === 'cash'} onChange={(e) => setPaymentMethod(e.target.value)} /> <span>Оплата при отриманні</span></label>
                <label className={paymentMethod === 'card' ? 'selected' : ''}><input type="radio" name="payment" value="card" checked={paymentMethod === 'card'} onChange={(e) => setPaymentMethod(e.target.value)} /> <span>Карткою онлайн</span></label>
              </div>
              <p className="secure-payment-note">🔒 Безпечна оплата через Stripe Checkout. Дані картки не зберігаються на сайті.</p>
              {paymentError && <p className="payment-error" role="alert">{paymentError}</p>}
              <button type="submit" className="primary-btn full-width" disabled={paymentProcessing}>
                {paymentProcessing ? 'Підключення до оплати...' : paymentMethod === 'card' ? `Перейти до оплати · ${formatPrice(discountedTotal)}` : 'Підтвердити замовлення'}
              </button>
            </form>
          </div>
        </div>
      )}

      {isAdminOpen && (
        <div className="modal-backdrop" onClick={() => setIsAdminOpen(false)}>
          <div className="modal admin-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>Панель адміністратора</h3>
              <button type="button" onClick={() => setIsAdminOpen(false)}>✕</button>
            </div>
            {!isSupabaseConfigured && <p className="admin-note">Supabase не налаштований: доступний лише локальний режим.</p>}
            {isSupabaseConfigured && !adminSession ? (
              <form className="admin-form" onSubmit={handleAdminLogin}>
                <input type="email" value={adminLogin.email} onChange={(e) => setAdminLogin({ ...adminLogin, email: e.target.value })} placeholder="Email адміністратора" required />
                <input type="password" value={adminLogin.password} onChange={(e) => setAdminLogin({ ...adminLogin, password: e.target.value })} placeholder="Пароль" required />
                <button type="submit" className="primary-btn full-width">Увійти</button>
              </form>
            ) : isSupabaseConfigured && !isAdmin ? (
              <div className="access-denied"><strong>Доступ обмежено</strong><p>Цей акаунт не має ролі адміністратора.</p></div>
            ) : <form className="admin-form" onSubmit={handleAddDrink}>
              <input value={drinkForm.title} onChange={(e) => setDrinkForm({ ...drinkForm, title: e.target.value })} placeholder="Назва напою" required />
              <div className="review-form-row">
                <input type="number" min="1" value={drinkForm.price} onChange={(e) => setDrinkForm({ ...drinkForm, price: e.target.value })} placeholder="Ціна, грн" required />
                <select value={drinkForm.type} onChange={(e) => setDrinkForm({ ...drinkForm, type: e.target.value })}><option value="hot">Гарячий</option><option value="iced">Холодний</option></select>
              </div>
              <input value={drinkForm.image} onChange={(e) => setDrinkForm({ ...drinkForm, image: e.target.value })} placeholder="URL зображення (необов’язково)" />
              <input type="file" accept="image/*" onChange={handleImageUpload} />
              <input value={drinkForm.ingredients} onChange={(e) => setDrinkForm({ ...drinkForm, ingredients: e.target.value })} placeholder="Інгредієнти через кому" />
              <textarea value={drinkForm.description} onChange={(e) => setDrinkForm({ ...drinkForm, description: e.target.value })} placeholder="Опис напою" required />
              <div className="admin-form-actions">
                <button type="submit" className="primary-btn full-width">{editingDrinkId ? 'Зберегти зміни' : 'Додати напій'}</button>
                {editingDrinkId && <button type="button" className="admin-cancel" onClick={() => { setEditingDrinkId(null); setDrinkForm({ title: '', price: '', type: 'hot', image: '', description: '', ingredients: '' }); }}>Скасувати</button>}
              </div>
            </form>
            }
            <div className="admin-list">
              <div className="admin-overview">
                <div><strong>{customCoffee.length}</strong><span>власних напоїв</span></div>
                <div><strong>{reviews.length}</strong><span>відгуків</span></div>
                <div><strong>{orders.length}</strong><span>замовлень</span></div>
              </div>
              <h4>Напої в меню</h4>
              {customCoffee.map((item) => (
                <div className="admin-list-item" key={item.id}>
                  <span>{item.title} <small>{formatPrice(item.price)}</small></span>
                  <div className="admin-item-actions"><button type="button" className="edit-btn" onClick={() => startEditingDrink(item)}>Редагувати</button><button type="button" className="remove-btn" onClick={() => deleteDrink(item.id)}>Видалити</button></div>
                </div>
              ))}
            </div>
            {isSupabaseConfigured && isAdmin && (
              <div className="orders-panel">
                <div className="orders-heading"><h4>Останні замовлення</h4><span>{ordersLoading ? 'Оновлення...' : 'Supabase'}</span></div>
                {orders.length === 0 ? <p className="admin-note">Замовлень поки немає.</p> : orders.map((order) => (
                  <div className="order-row" key={order.id}>
                    <div><strong>#{order.id} · {order.customer_name}</strong><small>{formatPrice(order.total)} · {order.phone}</small></div>
                    <select value={order.status} onChange={(event) => updateOrderStatus(order.id, event.target.value)} aria-label="Статус замовлення">
                      {orderStatuses.map((status) => <option value={status} key={status}>{orderStatusLabels[status]}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            )}
            {isSupabaseConfigured && isAdmin && <div className="moderation-panel"><div className="orders-heading"><h4>Модерація відгуків</h4><span>{adminReviews.filter((review) => !review.approved).length} очікують</span></div>{adminReviews.filter((review) => !review.approved).map((review) => <div className="moderation-row" key={review.id}><div><strong>{review.name}</strong><p>{review.text}</p></div><button type="button" className="edit-btn" onClick={() => moderateReview(review.id, true)}>Схвалити</button></div>)}</div>}
            {isSupabaseConfigured && isAdmin && <button type="button" className="admin-logout" onClick={() => supabase.auth.signOut()}><span>↪</span> Вийти з адмін-панелі</button>}
          </div>
        </div>
      )}

      {isQuizOpen && (
        <div className="modal-backdrop" onClick={() => setIsQuizOpen(false)}>
          <div className="modal quiz-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><h3>Підбір кави</h3><button type="button" onClick={() => setIsQuizOpen(false)}>✕</button></div>
            {quizStep < quizQuestions.length ? (
              <div className="quiz-content"><small>Крок {quizStep + 1} з {quizQuestions.length}</small><h4>{quizQuestions[quizStep].title}</h4><div className="quiz-options">{quizQuestions[quizStep].options.map(([value, label]) => <button type="button" key={value} onClick={() => { setQuizAnswers({ ...quizAnswers, [quizQuestions[quizStep].key]: value }); setQuizStep(quizStep + 1); }}>{label}</button>)}</div></div>
            ) : <div className="quiz-result"><span>Ваш match</span><h4>{getQuizRecommendation()?.title}</h4><p>{getQuizRecommendation()?.description}</p><button className="primary-btn" onClick={() => { addToCart(getQuizRecommendation()); setIsQuizOpen(false); }}>Додати в кошик</button></div>}
          </div>
        </div>
      )}
    </div>
  );
}
