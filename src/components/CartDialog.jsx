import { useState } from 'react';
import Modal from './Modal';
import { formatPrice } from '../lib/format';
import { srcSet } from '../data/cafe';
import { MAX_QUANTITY } from '../lib/cart';

const dateFormatter = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' });

function Pairings({ items, onAdd }) {
  if (!items.length) return null;
  return (
    <section className="pairings" aria-labelledby="pairings-title">
      <h3 id="pairings-title">До кави</h3>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <img src={item.image} srcSet={srcSet(item.image, [160, 240])} sizes="64px" alt="" width="64" height="64" loading="lazy" />
            <span>
              <strong>{item.title}</strong>
              <small className="muted">{formatPrice(item.price)}</small>
            </span>
            <button type="button" className="ghost-btn small" onClick={() => onAdd(item)} aria-label={`Додати ${item.title} в кошик`}>Додати</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function CartDialog({ open, onClose, cart, totals, coupon, onQuantity, onRemove, onApplyCoupon, onClearCoupon, onCheckout, pairings = [], onAdd, lastOrder, onRepeat }) {
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);

  const apply = async (event) => {
    event.preventDefault();
    if (!code.trim()) return;
    setChecking(true);
    const ok = await onApplyCoupon(code.trim().toUpperCase());
    setChecking(false);
    if (ok) setCode('');
  };

  return (
    <Modal open={open} onClose={onClose} title="Кошик">
      {cart.length === 0 ? (
        <div className="empty">
          <p>У кошику поки порожньо.</p>
          {lastOrder?.items?.length > 0 && (
            <div className="repeat-order">
              <p className="muted">
                Минулого разу{lastOrder.at ? ` (${dateFormatter.format(new Date(lastOrder.at))})` : ''}: {lastOrder.items.map((item) => `${item.title} × ${item.quantity}`).join(', ')}.
              </p>
              <button type="button" className="primary-btn" onClick={onRepeat}>Повторити замовлення</button>
            </div>
          )}
          <a href="#menu" className="ghost-btn" onClick={onClose}>Перейти до меню</a>
        </div>
      ) : (
        <>
          <ul className="cart-list">
            {cart.map((item) => (
              <li key={item.id} className="cart-item">
                <div className="cart-item-info">
                  <strong>{item.title}</strong>
                  <small className="muted">{formatPrice(item.price)} за шт.</small>
                </div>
                <div className="stepper" role="group" aria-label={`Кількість: ${item.title}`}>
                  <button type="button" onClick={() => onQuantity(item.id, -1)} aria-label={`Менше: ${item.title}`}>−</button>
                  <output aria-live="polite">{item.quantity}</output>
                  <button type="button" onClick={() => onQuantity(item.id, 1)} disabled={item.quantity >= MAX_QUANTITY} aria-label={`Більше: ${item.title}`}>+</button>
                </div>
                <strong className="cart-line-total">{formatPrice(item.price * item.quantity)}</strong>
                <button type="button" className="link-btn" onClick={() => onRemove(item.id)} aria-label={`Видалити ${item.title} з кошика`}>Видалити</button>
              </li>
            ))}
          </ul>

          <Pairings items={pairings} onAdd={onAdd} />

          {coupon ? (
            <p className="coupon-applied">
              Промокод <strong>{coupon.code}</strong> застосовано.
              <button type="button" className="link-btn" onClick={onClearCoupon}>Скасувати</button>
            </p>
          ) : (
            <form className="coupon-row" onSubmit={apply}>
              <label htmlFor="coupon-code" className="visually-hidden">Промокод</label>
              <input id="coupon-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Промокод" maxLength={32} autoComplete="off" />
              <button type="submit" className="ghost-btn" disabled={checking}>{checking ? 'Перевіряємо…' : 'Застосувати'}</button>
            </form>
          )}

          <dl className="totals">
            <div><dt>Позиції</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
            {totals.discount > 0 && <div><dt>Знижка</dt><dd>−{formatPrice(totals.discount)}</dd></div>}
            <div className="totals-sum"><dt>Разом</dt><dd>{formatPrice(totals.total)}</dd></div>
          </dl>

          <button type="button" className="primary-btn full" onClick={onCheckout}>Оформити замовлення</button>
        </>
      )}
    </Modal>
  );
}
