import { orderStatusLabels, orderStatuses, formatPrice, paymentStatusLabels } from '../lib/format';

export default function OrderTracker({ order, onDismiss }) {
  if (!order) return null;
  const currentIndex = Math.max(0, orderStatuses.indexOf(order.status));
  const isDone = order.status === 'completed';

  return (
    <section className="order-tracker" aria-labelledby="tracker-title" aria-live="polite">
      <div className="tracker-head">
        <div>
          <h2 id="tracker-title">Замовлення #{order.id}: {orderStatusLabels[order.status] || orderStatusLabels.new}</h2>
          <p className="muted">
            {formatPrice(order.total)}
            {order.payment_status ? `, ${paymentStatusLabels[order.payment_status] || order.payment_status}` : ''}.
            {' '}Статус оновлюється сам, щойно бариста бере замовлення в роботу.
          </p>
        </div>
        <button type="button" className="ghost-btn" onClick={onDismiss}>{isDone ? 'Сховати' : 'Приховати'}</button>
      </div>
      <ol className="tracker-steps">
        {orderStatuses.map((status, index) => (
          <li key={status} className={index <= currentIndex ? 'is-done' : ''} aria-current={index === currentIndex ? 'step' : undefined}>
            <span aria-hidden="true">{index + 1}</span>
            {orderStatusLabels[status]}
          </li>
        ))}
      </ol>
    </section>
  );
}
