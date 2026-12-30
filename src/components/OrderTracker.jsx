import { useEffect, useState } from 'react';
import { orderFlow, orderStatusLabels, formatPrice, paymentStatusLabels } from '../lib/format';

const timeFormatter = new Intl.DateTimeFormat('uk-UA', { hour: '2-digit', minute: '2-digit' });

const hints = {
  new: 'Бариста скоро візьме замовлення в роботу.',
  preparing: 'Готуємо: зазвичай це 5–10 хвилин.',
  ready: 'Готово! Передаємо кур’єру.',
  delivering: 'Кур’єр уже їде до вас.',
  completed: 'Смачного! Будемо раді відгуку.',
  cancelled: 'Замовлення скасоване. Якщо це помилка, зателефонуйте нам.',
};

function useNotificationPermission() {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState(supported ? Notification.permission : 'unsupported');
  const request = async () => {
    if (!supported) return;
    setPermission(await Notification.requestPermission());
  };
  return [permission, request];
}

export default function OrderTracker({ order, orders = [], onSelect, checkedAt, onDismiss, onRepeat, onPay }) {
  const [permission, requestPermission] = useNotificationPermission();
  const [, tick] = useState(0);
  // Перемальовуємо раз на хвилину, щоб «оновлено о…» не застарівало на вигляд.
  useEffect(() => {
    const timer = window.setInterval(() => tick((value) => value + 1), 60000);
    return () => window.clearInterval(timer);
  }, []);

  if (!order) return null;
  const isCancelled = order.status === 'cancelled';
  const isFinal = isCancelled || order.status === 'completed';
  const currentIndex = Math.max(0, orderFlow.indexOf(order.status));
  const isLive = !isFinal && Boolean(order.public_token);
  const canPay = isLive && onPay && order.payment_method === 'card' && order.payment_status === 'pending';
  // Кожен крок займає свою п’яту частину смуги, тож заливка стоїть рівно під підписами.
  const progress = isCancelled ? 0 : ((currentIndex + 1) / orderFlow.length) * 100;

  return (
    <section className={`order-tracker ${isCancelled ? 'is-cancelled' : ''}`} aria-labelledby="tracker-title">
      {orders.length > 1 && (
        <div className="tracker-switch" role="group" aria-label="Ваші замовлення">
          {orders.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === order.id} onClick={() => onSelect(item.id)}>
              #{item.id}
              <small>{item.payment_status === 'paid' && item.status === 'new' ? 'Оплачене' : orderStatusLabels[item.status] || orderStatusLabels.new}</small>
            </button>
          ))}
        </div>
      )}
      <div className="tracker-head">
        <div>
          <h2 id="tracker-title" aria-live="polite">
            Замовлення #{order.id}: {orderStatusLabels[order.status] || orderStatusLabels.new}
          </h2>
          <p className="muted">
            {formatPrice(order.total)}
            {order.payment_status ? `, ${paymentStatusLabels[order.payment_status] || order.payment_status}` : ''}.
            {' '}{hints[order.status] || hints.new}
          </p>
        </div>
        <div className="tracker-actions">
          {canPay && <button type="button" className="primary-btn small" onClick={onPay}>Оплатити карткою</button>}
          {isFinal && onRepeat && <button type="button" className="primary-btn small" onClick={onRepeat}>Замовити ще раз</button>}
          <button type="button" className="ghost-btn" onClick={onDismiss} aria-label={`Сховати замовлення #${order.id}`}>Сховати</button>
        </div>
      </div>

      {!isCancelled && (
        <>
          <div className="tracker-bar" role="progressbar" aria-label="Готовність замовлення" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <ol className="tracker-steps">
            {orderFlow.map((status, index) => (
              <li key={status} className={index <= currentIndex ? 'is-done' : ''} aria-current={index === currentIndex ? 'step' : undefined}>
                {orderStatusLabels[status]}
              </li>
            ))}
          </ol>
        </>
      )}

      <p className="tracker-foot muted">
        {isLive && <span className="live-dot" aria-hidden="true" />}
        {isFinal ? 'Замовлення завершене.' : isLive ? 'Статус оновлюється сам кожні 20 секунд.' : 'Ми зателефонуємо, щоб підтвердити замовлення.'}
        {isLive && checkedAt && ` Перевірено о ${timeFormatter.format(checkedAt)}.`}
        {isLive && permission === 'default' && (
          <button type="button" className="link-btn" onClick={requestPermission}>Сповістити, коли буде готове</button>
        )}
      </p>
    </section>
  );
}
