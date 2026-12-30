import { useState } from 'react';
import Modal from './Modal';
import Field from './Field';
import { formatPrice } from '../lib/format';
import { limits, validateAddress, validateName, validateOptional, validatePhone, hasErrors } from '../lib/validation';

const emptyForm = { name: '', phone: '', address: '', notes: '' };

export default function CheckoutDialog({ open, onClose, totals, canPayByCard, onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [sending, setSending] = useState(false);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (sending) return;
    const nextErrors = {
      name: validateName(form.name),
      phone: validatePhone(form.phone),
      address: validateAddress(form.address),
      notes: validateOptional(form.notes, limits.notes.max, 'Коментар'),
    };
    setErrors(nextErrors);
    setSubmitError('');
    if (hasErrors(nextErrors)) {
      const formElement = event.currentTarget;
      // Чекаємо, поки React позначить поля з помилками, і ставимо фокус на перше.
      requestAnimationFrame(() => formElement.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setSending(true);
    const result = await onSubmit({ customer: form, paymentMethod });
    setSending(false);
    if (result?.error) setSubmitError(result.error);
    else if (result?.ok) {
      setForm(emptyForm);
      setPaymentMethod('cash');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Оформлення замовлення">
      <form className="checkout-form" onSubmit={handleSubmit} noValidate>
        <Field label="Ім’я" value={form.name} onChange={update('name')} error={errors.name} maxLength={limits.name.max} autoComplete="name" />
        <Field label="Телефон" type="tel" inputMode="tel" value={form.phone} onChange={update('phone')} error={errors.phone} maxLength={limits.phone.max} autoComplete="tel" placeholder="+380 67 123 45 67" />
        <Field label="Адреса доставки" value={form.address} onChange={update('address')} error={errors.address} maxLength={limits.address.max} autoComplete="street-address" />
        <Field label="Коментар до замовлення (необов’язково)" multiline rows={3} value={form.notes} onChange={update('notes')} error={errors.notes} maxLength={limits.notes.max} />

        <fieldset className="payment">
          <legend>Оплата</legend>
          <label className={paymentMethod === 'cash' ? 'is-selected' : ''}>
            <input type="radio" name="payment" value="cash" checked={paymentMethod === 'cash'} onChange={(event) => setPaymentMethod(event.target.value)} />
            <span>Готівкою або карткою при отриманні</span>
          </label>
          <label className={paymentMethod === 'card' ? 'is-selected' : ''}>
            <input type="radio" name="payment" value="card" disabled={!canPayByCard} checked={paymentMethod === 'card'} onChange={(event) => setPaymentMethod(event.target.value)} />
            <span>
              Карткою онлайн через Stripe
              {!canPayByCard && <small className="muted"> (зараз недоступно)</small>}
            </span>
          </label>
          {paymentMethod === 'card' && <p className="muted small">Дані картки вводяться на сторінці Stripe. Наш сайт їх не бачить і не зберігає.</p>}
        </fieldset>

        {submitError && <p className="form-error" role="alert">{submitError}</p>}

        <button type="submit" className="primary-btn full" disabled={sending}>
          {sending ? 'Оформлюємо…' : paymentMethod === 'card' ? `Перейти до оплати ${formatPrice(totals.total)}` : `Підтвердити замовлення на ${formatPrice(totals.total)}`}
        </button>
      </form>
    </Modal>
  );
}
