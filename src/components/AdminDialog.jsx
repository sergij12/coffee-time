import { useCallback, useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import Field from './Field';
import { categories, formatPrice, orderStatusLabels, orderStatuses, paymentStatusLabels } from '../lib/format';
import * as api from '../lib/api';

const emptyItem = { title: '', price: '', type: 'hot', image: '', description: '', ingredients: '', available: true, featured: false };
const emptyCoupon = { code: '', discount_type: 'percent', discount_value: '', expires_at: '' };
const dateFormatter = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dayFormatter = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short' });
const ORDERS_REFRESH_MS = 30000;

const tabs = [
  ['overview', 'Огляд'],
  ['menu', 'Меню'],
  ['orders', 'Замовлення'],
  ['coupons', 'Промокоди'],
  ['reviews', 'Відгуки й заявки'],
];

function isSafeImageUrl(value) {
  if (!value) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function LoginForm({ notify }) {
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    setError('');
    const { data, error: signInError } = await api.auth.signIn(credentials);
    setSending(false);
    if (signInError) {
      setError('Не вдалося увійти: перевірте email і пароль.');
      return;
    }
    if (data.session?.user?.app_metadata?.role !== 'admin') {
      await api.auth.signOut();
      setError('Цей акаунт не має ролі адміністратора.');
      return;
    }
    setCredentials({ email: '', password: '' });
    notify('Ви увійшли як адміністратор.', 'success');
  };

  return (
    <form className="admin-login" onSubmit={submit}>
      <Field label="Email" type="email" required autoComplete="username" value={credentials.email} onChange={(event) => setCredentials({ ...credentials, email: event.target.value })} />
      <Field label="Пароль" type="password" required autoComplete="current-password" value={credentials.password} onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} />
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="primary-btn full" disabled={sending}>{sending ? 'Входимо…' : 'Увійти'}</button>
    </form>
  );
}

// ---------- Огляд ----------
function startOfDay(date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function Overview({ notify, onOpenOrders }) {
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    api.adminLoadStats().then(setOrders).catch(() => { setOrders([]); notify('Не вдалося завантажити статистику.', 'error'); });
  }, [notify]);

  const stats = useMemo(() => {
    if (!orders) return null;
    const valid = orders.filter((order) => order.status !== 'cancelled');
    const today = startOfDay(new Date());
    const weekAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);
    const sum = (list) => list.reduce((total, order) => total + Number(order.total || 0), 0);
    const todayOrders = valid.filter((order) => new Date(order.created_at) >= today);
    const weekOrders = valid.filter((order) => new Date(order.created_at) >= weekAgo);

    const days = Array.from({ length: 7 }, (_, index) => {
      const from = new Date(weekAgo.getTime() + index * 24 * 60 * 60 * 1000);
      const to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
      const list = weekOrders.filter((order) => { const at = new Date(order.created_at); return at >= from && at < to; });
      return { label: dayFormatter.format(from), revenue: sum(list), count: list.length };
    });

    const counts = new Map();
    valid.forEach((order) => (Array.isArray(order.items) ? order.items : []).forEach((line) => {
      const key = line.title || `#${line.id}`;
      counts.set(key, (counts.get(key) || 0) + Number(line.quantity || 0));
    }));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

    return {
      todayCount: todayOrders.length,
      todayRevenue: sum(todayOrders),
      weekCount: weekOrders.length,
      weekRevenue: sum(weekOrders),
      average: weekOrders.length ? sum(weekOrders) / weekOrders.length : 0,
      active: orders.filter((order) => ['new', 'preparing', 'ready', 'delivering'].includes(order.status)).length,
      days,
      top,
    };
  }, [orders]);

  if (!stats) return <p className="muted">Рахуємо…</p>;
  const maxDay = Math.max(1, ...stats.days.map((day) => day.revenue));
  const maxTop = Math.max(1, ...stats.top.map(([, count]) => count));

  return (
    <div className="admin-overview">
      <dl className="stat-grid">
        <div><dt>Сьогодні</dt><dd>{formatPrice(stats.todayRevenue)}</dd><small className="muted">{stats.todayCount} замовл.</small></div>
        <div><dt>За 7 днів</dt><dd>{formatPrice(stats.weekRevenue)}</dd><small className="muted">{stats.weekCount} замовл.</small></div>
        <div><dt>Середній чек</dt><dd>{formatPrice(Math.round(stats.average))}</dd><small className="muted">за 7 днів</small></div>
        <div>
          <dt>У роботі зараз</dt><dd>{stats.active}</dd>
          {stats.active > 0 && <button type="button" className="link-btn" onClick={onOpenOrders}>Відкрити</button>}
        </div>
      </dl>

      <section aria-labelledby="stats-days">
        <h3 id="stats-days">Виручка по днях</h3>
        <ul className="bar-list">
          {stats.days.map((day) => (
            <li key={day.label}>
              <span className="bar-label">{day.label}</span>
              <span className="bar-track"><span className="bar-fill" style={{ width: `${(day.revenue / maxDay) * 100}%` }} /></span>
              <span className="bar-value">{formatPrice(day.revenue)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="stats-top">
        <h3 id="stats-top">Найпопулярніше за 30 днів</h3>
        {stats.top.length === 0 ? <p className="muted">Ще немає замовлень за цей період.</p> : (
          <ul className="bar-list">
            {stats.top.map(([title, count]) => (
              <li key={title}>
                <span className="bar-label">{title}</span>
                <span className="bar-track"><span className="bar-fill" style={{ width: `${(count / maxTop) * 100}%` }} /></span>
                <span className="bar-value">{count} шт.</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------- Меню ----------
function MenuManager({ items, onItemsChange, notify }) {
  const [form, setForm] = useState(emptyItem);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
  };
  const resetForm = () => { setForm(emptyItem); setEditingId(null); };

  const edit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      price: String(item.price),
      type: item.type,
      image: item.image || '',
      description: item.description,
      ingredients: (item.ingredients || []).join(', '),
      available: item.available,
      featured: item.featured,
    });
    document.getElementById('admin-item-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const save = async (event) => {
    event.preventDefault();
    if (!isSafeImageUrl(form.image)) {
      notify('Посилання на фото має починатися з https://', 'error');
      return;
    }
    const payload = {
      title: form.title.trim().slice(0, 80),
      price: Number(form.price),
      type: form.type,
      image: form.image.trim() || null,
      description: form.description.trim().slice(0, 500),
      ingredients: form.ingredients.split(',').map((part) => part.trim()).filter(Boolean).slice(0, 8),
      available: form.available,
      featured: form.featured,
    };
    if (!payload.title || !payload.description || !(payload.price > 0)) {
      notify('Заповніть назву, опис і ціну більше 0.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await api.adminSaveDrink(editingId, payload);
      onItemsChange((current) => (editingId ? current.map((item) => (item.id === editingId ? saved : item)) : [...current, saved]));
      notify(editingId ? 'Зміни збережено.' : `«${saved.title}» додано в меню.`, 'success');
      resetForm();
    } catch {
      notify('Не вдалося зберегти позицію. Перевірте, що ви увійшли як адміністратор.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (item, key) => {
    const value = !item[key];
    onItemsChange((current) => current.map((entry) => (entry.id === item.id ? { ...entry, [key]: value } : entry)));
    try {
      await api.adminSaveDrink(item.id, { [key]: value });
    } catch {
      onItemsChange((current) => current.map((entry) => (entry.id === item.id ? { ...entry, [key]: !value } : entry)));
      notify('Не вдалося зберегти зміну.', 'error');
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Видалити «${item.title}» з меню назавжди? Якщо позиція тимчасово закінчилась, краще зняти позначку «В наявності».`)) return;
    try {
      await api.adminDeleteDrink(item.id);
      onItemsChange((current) => current.filter((entry) => entry.id !== item.id));
      if (editingId === item.id) resetForm();
      notify('Позицію видалено з меню.', 'success');
    } catch {
      notify('Не вдалося видалити позицію.', 'error');
    }
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await api.adminUploadImage(file);
      setForm((current) => ({ ...current, image: url }));
      notify('Фото завантажено.', 'success');
    } catch (error) {
      notify(error.message || 'Не вдалося завантажити фото.', 'error');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const grouped = categories
    .map((category) => ({ ...category, items: items.filter((item) => item.type === category.value) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="admin-menu">
      <section aria-labelledby="admin-item-form">
        <h3 id="admin-item-form">{editingId ? `Редагування: ${form.title || 'позиція'}` : 'Нова позиція'}</h3>
        <form className="admin-form" onSubmit={save}>
          <Field label="Назва" required maxLength={80} value={form.title} onChange={update('title')} />
          <div className="form-row">
            <Field label="Ціна, грн" type="number" min="1" max="10000" step="1" required value={form.price} onChange={update('price')} />
            <div className="field">
              <label htmlFor="item-type">Категорія</label>
              <select id="item-type" value={form.type} onChange={update('type')}>
                {categories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
              </select>
            </div>
          </div>
          <div className="check-row">
            <label><input type="checkbox" checked={form.available} onChange={update('available')} /> В наявності</label>
            <label><input type="checkbox" checked={form.featured} onChange={update('featured')} /> Хіт: показати на дошці дня</label>
          </div>
          <Field label="Посилання на фото (https://…)" type="url" value={form.image} onChange={update('image')} />
          <div className="field">
            <label htmlFor="item-file">Або завантажте фото (JPG, PNG, WebP до 3 МБ)</label>
            <input id="item-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadImage} disabled={uploading} />
          </div>
          {form.image && isSafeImageUrl(form.image) && <img className="admin-preview" src={form.image} alt="Фото позиції" width="160" height="128" />}
          <Field label="Склад через кому" value={form.ingredients} onChange={update('ingredients')} maxLength={200} />
          <Field label="Опис" multiline rows={3} required maxLength={500} value={form.description} onChange={update('description')} />
          <div className="admin-form-actions">
            <button type="submit" className="primary-btn" disabled={saving || uploading}>{editingId ? 'Зберегти зміни' : 'Додати в меню'}</button>
            {editingId && <button type="button" className="ghost-btn" onClick={resetForm}>Скасувати</button>}
          </div>
        </form>
      </section>

      <section aria-labelledby="admin-items">
        <h3 id="admin-items">У меню ({items.length})</h3>
        {items.length === 0 ? <p className="muted">У базі ще немає позицій. Сайт показує запасне меню.</p> : grouped.map((group) => (
          <div key={group.value} className="admin-group">
            <h4>{group.label} <small className="muted">{group.items.length}</small></h4>
            <ul className="admin-list">
              {group.items.map((item) => (
                <li key={item.id} className={item.available ? '' : 'is-off'}>
                  <span>
                    <strong>{item.title}</strong>
                    <small className="muted">{formatPrice(item.price)}{item.available ? '' : ', немає в наявності'}</small>
                  </span>
                  <span className="admin-actions">
                    <label className="switch"><input type="checkbox" checked={item.available} onChange={() => quickToggle(item, 'available')} aria-label={`${item.title}: в наявності`} /> <span aria-hidden="true">В наявності</span></label>
                    <label className="switch"><input type="checkbox" checked={item.featured} onChange={() => quickToggle(item, 'featured')} aria-label={`${item.title}: хіт`} /> <span aria-hidden="true">Хіт</span></label>
                    <button type="button" className="link-btn" onClick={() => edit(item)}>Редагувати</button>
                    <button type="button" className="link-btn danger" onClick={() => remove(item)}>Видалити</button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}

// ---------- Замовлення ----------
function OrdersManager({ notify }) {
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const fresh = await api.adminLoadOrders({ status, search: query });
      setOrders((current) => {
        const known = new Set(current.map((order) => order.id));
        const added = fresh.filter((order) => !known.has(order.id) && order.status === 'new');
        if (quiet && current.length && added.length) notify(`Нове замовлення: ${added.map((order) => `#${order.id}`).join(', ')}.`, 'success');
        return fresh;
      });
    } catch {
      notify('Не вдалося завантажити замовлення.', 'error');
    } finally {
      setLoading(false);
    }
  }, [status, query, notify]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = window.setInterval(() => { if (!document.hidden) load({ quiet: true }); }, ORDERS_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [autoRefresh, load]);

  const changeStatus = async (order, next) => {
    if (next === 'cancelled' && !window.confirm(`Скасувати замовлення #${order.id}? Гість побачить статус «Скасоване».`)) return;
    const previous = order.status;
    setOrders((current) => current.map((item) => (item.id === order.id ? { ...item, status: next } : item)));
    try {
      await api.adminUpdateOrderStatus(order.id, next);
    } catch {
      setOrders((current) => current.map((item) => (item.id === order.id ? { ...item, status: previous } : item)));
      notify('Не вдалося змінити статус.', 'error');
    }
  };

  return (
    <section aria-labelledby="admin-orders">
      <h3 id="admin-orders" className="visually-hidden">Замовлення</h3>
      <form className="orders-toolbar" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }}>
        <div className="field">
          <label htmlFor="orders-status">Показати</label>
          <select id="orders-status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="active">У роботі</option>
            <option value="all">Усі</option>
            {orderStatuses.map((value) => <option key={value} value={value}>{orderStatusLabels[value]}</option>)}
          </select>
        </div>
        <div className="field grow">
          <label htmlFor="orders-search">Номер замовлення або телефон</label>
          <input id="orders-search" type="search" inputMode="tel" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="#24 або 067 123 45 67" maxLength={20} />
        </div>
        <button type="submit" className="ghost-btn">Знайти</button>
        <label className="switch"><input type="checkbox" checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} /> Оновлювати кожні 30 с</label>
      </form>

      {loading ? <p className="muted">Завантажуємо…</p> : orders.length === 0 ? (
        <p className="muted">{status === 'active' && !query ? 'Зараз немає замовлень у роботі.' : 'Нічого не знайшли.'}</p>
      ) : (
        <ul className="admin-list orders-list">
          {orders.map((order) => (
            <li key={order.id} className={`order-row status-${order.status}`}>
              <span>
                <strong>#{order.id} {order.customer_name}, {formatPrice(order.total)}</strong>
                <small>{(Array.isArray(order.items) ? order.items : []).map((line) => `${line.title} × ${line.quantity}`).join(', ')}</small>
                <small className="muted">
                  {paymentStatusLabels[order.payment_status] || order.payment_status}, <a href={`tel:${order.phone.replace(/[^\d+]/g, '')}`}>{order.phone}</a>, {order.address}, {dateFormatter.format(new Date(order.created_at))}
                </small>
                {order.notes && <small className="order-notes">Коментар: {order.notes}</small>}
              </span>
              <select value={order.status} onChange={(event) => changeStatus(order, event.target.value)} aria-label={`Статус замовлення #${order.id}`}>
                {orderStatuses.map((value) => <option key={value} value={value}>{orderStatusLabels[value]}</option>)}
              </select>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- Промокоди ----------
function CouponsManager({ notify }) {
  const [coupons, setCoupons] = useState(null);
  const [form, setForm] = useState(emptyCoupon);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.adminLoadCoupons().then(setCoupons).catch(() => { setCoupons([]); notify('Не вдалося завантажити промокоди.', 'error'); });
  }, [notify]);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    const code = form.code.trim().toUpperCase();
    const value = Number(form.discount_value);
    if (!/^[A-Z0-9-]{3,32}$/.test(code)) {
      notify('Код: від 3 до 32 латинських літер, цифр або дефісів.', 'error');
      return;
    }
    if (!(value > 0) || (form.discount_type === 'percent' && value > 90)) {
      notify(form.discount_type === 'percent' ? 'Знижка у відсотках: від 1 до 90.' : 'Знижка має бути більшою за 0.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await api.adminSaveCoupon({
        code,
        discount_type: form.discount_type,
        discount_value: value,
        expires_at: form.expires_at ? new Date(`${form.expires_at}T23:59:59`).toISOString() : null,
      });
      setCoupons((current) => [saved, ...(current || [])]);
      setForm(emptyCoupon);
      notify(`Промокод ${code} створено.`, 'success');
    } catch (error) {
      notify(error?.code === '23505' ? `Промокод ${code} уже існує.` : 'Не вдалося створити промокод.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (coupon) => {
    try {
      await api.adminSetCouponActive(coupon.id, !coupon.active);
      setCoupons((current) => current.map((item) => (item.id === coupon.id ? { ...item, active: !coupon.active } : item)));
    } catch {
      notify('Не вдалося змінити промокод.', 'error');
    }
  };

  const expired = (coupon) => coupon.expires_at && new Date(coupon.expires_at) < new Date();

  return (
    <div className="admin-coupons">
      <section aria-labelledby="coupon-form">
        <h3 id="coupon-form">Новий промокод</h3>
        <form className="admin-form" onSubmit={save}>
          <div className="form-row">
            <Field label="Код" required maxLength={32} value={form.code} onChange={update('code')} placeholder="SPRING15" autoComplete="off" />
            <div className="field">
              <label htmlFor="coupon-type">Тип знижки</label>
              <select id="coupon-type" value={form.discount_type} onChange={update('discount_type')}>
                <option value="percent">Відсоток</option>
                <option value="fixed">Сума, грн</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <Field label={form.discount_type === 'percent' ? 'Знижка, %' : 'Знижка, грн'} type="number" min="1" max={form.discount_type === 'percent' ? 90 : 10000} required value={form.discount_value} onChange={update('discount_value')} />
            <Field label="Діє до (необов’язково)" type="date" value={form.expires_at} onChange={update('expires_at')} />
          </div>
          <div className="admin-form-actions">
            <button type="submit" className="primary-btn" disabled={saving}>Створити промокод</button>
          </div>
        </form>
      </section>

      <section aria-labelledby="coupon-list">
        <h3 id="coupon-list">Усі промокоди</h3>
        {!coupons ? <p className="muted">Завантажуємо…</p> : coupons.length === 0 ? <p className="muted">Промокодів ще немає.</p> : (
          <ul className="admin-list">
            {coupons.map((coupon) => (
              <li key={coupon.id} className={coupon.active && !expired(coupon) ? '' : 'is-off'}>
                <span>
                  <strong>{coupon.code}</strong>
                  <small className="muted">
                    {coupon.discount_type === 'percent' ? `−${Number(coupon.discount_value)}%` : `−${formatPrice(coupon.discount_value)}`}
                    {coupon.expires_at ? `, до ${dayFormatter.format(new Date(coupon.expires_at))}` : ', без терміну'}
                    {expired(coupon) ? ', термін минув' : ''}
                  </small>
                </span>
                <label className="switch"><input type="checkbox" checked={coupon.active} onChange={() => toggle(coupon)} aria-label={`Промокод ${coupon.code} діє`} /> <span aria-hidden="true">Діє</span></label>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------- Відгуки й заявки ----------
function ReviewsManager({ notify }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.adminLoadDashboard().then(setData).catch(() => { setData({ reviews: [], requests: [] }); notify('Не вдалося завантажити відгуки.', 'error'); });
  }, [notify]);

  const moderate = async (review, approved) => {
    try {
      await api.adminModerateReview(review.id, approved);
      setData((current) => ({ ...current, reviews: current.reviews.map((item) => (item.id === review.id ? { ...item, approved } : item)) }));
      notify(approved ? 'Відгук опубліковано.' : 'Відгук приховано.', 'success');
    } catch {
      notify('Не вдалося оновити відгук.', 'error');
    }
  };

  if (!data) return <p className="muted">Завантажуємо…</p>;
  const pending = data.reviews.filter((review) => !review.approved);
  const published = data.reviews.filter((review) => review.approved).slice(0, 10);

  return (
    <div className="admin-reviews">
      <section aria-labelledby="admin-pending">
        <h3 id="admin-pending">На перевірці ({pending.length})</h3>
        {pending.length === 0 ? <p className="muted">Нових відгуків немає.</p> : (
          <ul className="admin-list">
            {pending.map((review) => (
              <li key={review.id} className="moderation-row">
                <span><strong>{review.name}, {review.rating}/5</strong><small>{review.text}</small></span>
                <span className="admin-actions">
                  <button type="button" className="link-btn" onClick={() => moderate(review, true)}>Опублікувати</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {published.length > 0 && (
        <section aria-labelledby="admin-published">
          <h3 id="admin-published">Опубліковані</h3>
          <ul className="admin-list">
            {published.map((review) => (
              <li key={review.id} className="moderation-row">
                <span><strong>{review.name}, {review.rating}/5</strong><small>{review.text}</small></span>
                <span className="admin-actions">
                  <button type="button" className="link-btn danger" onClick={() => moderate(review, false)}>Приховати</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="admin-requests">
        <h3 id="admin-requests">Заявки з сайту</h3>
        {data.requests.length === 0 ? <p className="muted">Заявок немає.</p> : (
          <ul className="admin-list">
            {data.requests.map((request) => (
              <li key={request.id} className="moderation-row">
                <span>
                  <strong>{request.name}, <a href={`tel:${String(request.phone).replace(/[^\d+]/g, '')}`}>{request.phone}</a></strong>
                  <small>{request.message}</small>
                  {request.created_at && <small className="muted">{dateFormatter.format(new Date(request.created_at))}</small>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function AdminDialog({ open, onClose, session, isAdmin, drinks, onDrinksChange, notify }) {
  const [tab, setTab] = useState('overview');

  return (
    <Modal open={open} onClose={onClose} title="Панель адміністратора" wide>
      {!api.isSupabaseConfigured ? (
        <p className="notice">Supabase не налаштований: додайте VITE_SUPABASE_URL і VITE_SUPABASE_ANON_KEY у файл .env.local.</p>
      ) : !session ? (
        <LoginForm notify={notify} />
      ) : !isAdmin ? (
        <div className="notice">
          <p>Цей акаунт не має ролі адміністратора.</p>
          <button type="button" className="ghost-btn" onClick={() => api.auth.signOut()}>Вийти</button>
        </div>
      ) : (
        <div className="admin">
          <div className="admin-tabs segmented" role="group" aria-label="Розділи панелі">
            {tabs.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}>{label}</button>
            ))}
          </div>

          {open && tab === 'overview' && <Overview notify={notify} onOpenOrders={() => setTab('orders')} />}
          {open && tab === 'menu' && <MenuManager items={drinks} onItemsChange={onDrinksChange} notify={notify} />}
          {open && tab === 'orders' && <OrdersManager notify={notify} />}
          {open && tab === 'coupons' && <CouponsManager notify={notify} />}
          {open && tab === 'reviews' && <ReviewsManager notify={notify} />}

          <div className="admin-foot">
            <button type="button" className="ghost-btn" onClick={() => api.auth.signOut()}>Вийти з панелі</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
