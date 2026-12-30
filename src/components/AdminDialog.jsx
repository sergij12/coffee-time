import { useEffect, useState } from 'react';
import Modal from './Modal';
import Field from './Field';
import { formatPrice, orderStatusLabels, orderStatuses, paymentStatusLabels } from '../lib/format';
import * as api from '../lib/api';

const emptyDrink = { title: '', price: '', type: 'hot', image: '', description: '', ingredients: '' };
const dateFormatter = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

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

export default function AdminDialog({ open, onClose, session, isAdmin, drinks, onDrinksChange, notify }) {
  const [form, setForm] = useState(emptyDrink);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dashboard, setDashboard] = useState({ orders: [], reviews: [], requests: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !isAdmin) return;
    setLoading(true);
    api.adminLoadDashboard()
      .then(setDashboard)
      .catch(() => notify('Не вдалося завантажити замовлення і відгуки.', 'error'))
      .finally(() => setLoading(false));
  }, [open, isAdmin, notify]);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const resetForm = () => { setForm(emptyDrink); setEditingId(null); };

  const saveDrink = async (event) => {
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
    };
    if (!payload.title || !payload.description || !(payload.price > 0)) {
      notify('Заповніть назву, опис і ціну більше 0.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await api.adminSaveDrink(editingId, payload);
      onDrinksChange((current) => (editingId ? current.map((item) => (item.id === editingId ? saved : item)) : [...current, saved]));
      notify(editingId ? 'Зміни збережено.' : 'Напій додано в меню.', 'success');
      resetForm();
    } catch {
      notify('Не вдалося зберегти напій. Перевірте, що ви увійшли як адміністратор.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeDrink = async (item) => {
    if (!window.confirm(`Видалити «${item.title}» з меню? Цю дію не можна скасувати.`)) return;
    try {
      await api.adminDeleteDrink(item.id);
      onDrinksChange((current) => current.filter((drink) => drink.id !== item.id));
      notify('Напій видалено з меню.', 'success');
    } catch {
      notify('Не вдалося видалити напій.', 'error');
    }
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const url = await api.adminUploadImage(file);
      setForm((current) => ({ ...current, image: url }));
      notify('Фото завантажено.', 'success');
    } catch (error) {
      notify(error.message || 'Не вдалося завантажити фото.', 'error');
    }
  };

  const changeStatus = async (order, status) => {
    try {
      await api.adminUpdateOrderStatus(order.id, status);
      setDashboard((current) => ({ ...current, orders: current.orders.map((item) => (item.id === order.id ? { ...item, status } : item)) }));
    } catch {
      notify('Не вдалося змінити статус.', 'error');
    }
  };

  const moderate = async (review, approved) => {
    try {
      await api.adminModerateReview(review.id, approved);
      setDashboard((current) => ({ ...current, reviews: current.reviews.map((item) => (item.id === review.id ? { ...item, approved } : item)) }));
      notify(approved ? 'Відгук опубліковано.' : 'Відгук приховано.', 'success');
    } catch {
      notify('Не вдалося оновити відгук.', 'error');
    }
  };

  const pendingReviews = dashboard.reviews.filter((review) => !review.approved);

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
          <section aria-labelledby="admin-drinks">
            <h3 id="admin-drinks">{editingId ? 'Редагування напою' : 'Новий напій'}</h3>
            <form className="admin-form" onSubmit={saveDrink}>
              <Field label="Назва" required maxLength={80} value={form.title} onChange={update('title')} />
              <div className="form-row">
                <Field label="Ціна, грн" type="number" min="1" max="10000" step="1" required value={form.price} onChange={update('price')} />
                <div className="field">
                  <label htmlFor="drink-type">Тип</label>
                  <select id="drink-type" value={form.type} onChange={update('type')}>
                    <option value="hot">Гарячий</option>
                    <option value="iced">Холодний</option>
                  </select>
                </div>
              </div>
              <Field label="Посилання на фото (https://…)" type="url" value={form.image} onChange={update('image')} />
              <div className="field">
                <label htmlFor="drink-file">Або завантажте фото (JPG, PNG, WebP до 3 МБ)</label>
                <input id="drink-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadImage} />
              </div>
              <Field label="Склад через кому" value={form.ingredients} onChange={update('ingredients')} maxLength={200} />
              <Field label="Опис" multiline rows={3} required maxLength={500} value={form.description} onChange={update('description')} />
              <div className="admin-form-actions">
                <button type="submit" className="primary-btn" disabled={saving}>{editingId ? 'Зберегти зміни' : 'Додати напій'}</button>
                {editingId && <button type="button" className="ghost-btn" onClick={resetForm}>Скасувати</button>}
              </div>
            </form>

            <h3>Напої в меню ({drinks.length})</h3>
            {drinks.length === 0 ? <p className="muted">У базі ще немає напоїв. Сайт показує запасне меню.</p> : (
              <ul className="admin-list">
                {drinks.map((item) => (
                  <li key={item.id}>
                    <span>{item.title} <small className="muted">{formatPrice(item.price)}</small></span>
                    <span className="admin-actions">
                      <button type="button" className="link-btn" onClick={() => { setEditingId(item.id); setForm({ title: item.title, price: String(item.price), type: item.type, image: item.image || '', description: item.description, ingredients: (item.ingredients || []).join(', ') }); }}>Редагувати</button>
                      <button type="button" className="link-btn danger" onClick={() => removeDrink(item)}>Видалити</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="admin-orders">
            <h3 id="admin-orders">Останні замовлення {loading && <small className="muted">оновлюємо…</small>}</h3>
            {dashboard.orders.length === 0 ? <p className="muted">Замовлень поки немає.</p> : (
              <ul className="admin-list">
                {dashboard.orders.map((order) => (
                  <li key={order.id} className="order-row">
                    <span>
                      <strong>#{order.id} {order.customer_name}</strong>
                      <small className="muted">
                        {formatPrice(order.total)}, {paymentStatusLabels[order.payment_status] || order.payment_status}, <a href={`tel:${order.phone}`}>{order.phone}</a>, {dateFormatter.format(new Date(order.created_at))}
                      </small>
                    </span>
                    <select value={order.status} onChange={(event) => changeStatus(order, event.target.value)} aria-label={`Статус замовлення #${order.id}`}>
                      {orderStatuses.map((status) => <option key={status} value={status}>{orderStatusLabels[status]}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="admin-reviews">
            <h3 id="admin-reviews">Відгуки на перевірці ({pendingReviews.length})</h3>
            {pendingReviews.length === 0 ? <p className="muted">Нових відгуків немає.</p> : (
              <ul className="admin-list">
                {pendingReviews.map((review) => (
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

          {dashboard.requests.length > 0 && (
            <section aria-labelledby="admin-requests">
              <h3 id="admin-requests">Заявки</h3>
              <ul className="admin-list">
                {dashboard.requests.map((request) => (
                  <li key={request.id} className="moderation-row">
                    <span><strong>{request.name}, <a href={`tel:${request.phone}`}>{request.phone}</a></strong><small>{request.message}</small></span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <button type="button" className="ghost-btn" onClick={() => api.auth.signOut()}>Вийти з панелі</button>
        </div>
      )}
    </Modal>
  );
}
