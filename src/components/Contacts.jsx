import { useState } from 'react';
import Field from './Field';
import { cafe } from '../data/cafe';
import { limits, validateName, validatePhone, validateText, hasErrors } from '../lib/validation';

const emptyForm = { name: '', phone: '', message: '' };

// Заявка — окремий запис у contact_requests, а не порожнє замовлення, як було раніше.
export default function Contacts({ onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {
      name: validateName(form.name),
      phone: validatePhone(form.phone),
      message: validateText(form.message, limits.message, 'Повідомлення'),
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    setSending(true);
    const ok = await onSubmit({ name: form.name.trim(), phone: form.phone.trim(), message: form.message.trim() });
    setSending(false);
    if (ok) setForm(emptyForm);
  };

  return (
    <section className="contacts" id="contacts" aria-labelledby="contacts-title">
      <div className="contacts-info">
        <h2 id="contacts-title">Контакти</h2>
        <address>
          <p>{cafe.address}</p>
          <p><a href={`tel:${cafe.phoneHref}`}>{cafe.phone}</a></p>
          <p><a href={`mailto:${cafe.email}`}>{cafe.email}</a></p>
        </address>
        <dl className="hours">
          {cafe.hours.map((row) => (
            <div key={row.days}><dt>{row.days}</dt><dd>{row.time}</dd></div>
          ))}
        </dl>
        <p className="muted">Кейтеринг, кава для офісу чи оптове зерно: напишіть, і ми передзвонимо протягом робочого дня.</p>
      </div>

      <form className="contact-form card" onSubmit={handleSubmit} noValidate>
        <h3>Залишити заявку</h3>
        <Field label="Ім’я" value={form.name} onChange={update('name')} error={errors.name} maxLength={limits.name.max} autoComplete="name" />
        <Field label="Телефон" type="tel" inputMode="tel" value={form.phone} onChange={update('phone')} error={errors.phone} maxLength={limits.phone.max} autoComplete="tel" placeholder="+380 67 123 45 67" />
        <Field label="Повідомлення" multiline rows={4} value={form.message} onChange={update('message')} error={errors.message} maxLength={limits.message.max} />
        <button type="submit" className="primary-btn" disabled={sending}>{sending ? 'Надсилаємо…' : 'Надіслати заявку'}</button>
      </form>
    </section>
  );
}
