import { useState } from 'react';
import Field from './Field';
import { limits, validateName, validateText, hasErrors } from '../lib/validation';

const stars = (rating) => '★'.repeat(rating) + '☆'.repeat(5 - rating);
const emptyForm = { name: '', rating: '5', text: '' };

export default function Reviews({ reviews, onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {
      name: validateName(form.name),
      text: validateText(form.text, limits.reviewText, 'Відгук'),
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    setSending(true);
    const ok = await onSubmit({ name: form.name.trim(), rating: Number(form.rating), text: form.text.trim() });
    setSending(false);
    if (ok) setForm(emptyForm);
  };

  return (
    <section className="reviews" id="reviews" aria-labelledby="reviews-title">
      <div className="reviews-feed">
      <h2 id="reviews-title">Відгуки гостей</h2>

      {reviews.length === 0 ? (
        <p className="muted">Відгуків поки немає. Розкажіть першим, як вам наша кава: форма поруч.</p>
      ) : (
        <ul className="review-list">
          {reviews.slice(0, 6).map((review) => (
            <li key={review.id}>
              <blockquote>
                <p className="stars" aria-label={`Оцінка ${review.rating} з 5`}>{stars(Number(review.rating))}</p>
                <p>{review.text}</p>
                <footer>{review.name}</footer>
              </blockquote>
            </li>
          ))}
        </ul>
      )}
      </div>

      <form className="review-form card" onSubmit={handleSubmit} noValidate>
        <h3>Залишити відгук</h3>
        <div className="form-row">
          <Field label="Ваше ім’я" value={form.name} onChange={update('name')} error={errors.name} maxLength={limits.name.max} autoComplete="given-name" />
          <div className="field">
            <label htmlFor="review-rating">Оцінка</label>
            <select id="review-rating" value={form.rating} onChange={update('rating')}>
              {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{stars(value)} ({value})</option>)}
            </select>
          </div>
        </div>
        <Field label="Що сподобалось або що покращити?" multiline rows={4} value={form.text} onChange={update('text')} error={errors.text} maxLength={limits.reviewText.max} />
        <p className="muted small">Відгук з’явиться на сайті після перевірки.</p>
        <button type="submit" className="primary-btn" disabled={sending}>{sending ? 'Надсилаємо…' : 'Надіслати відгук'}</button>
      </form>
    </section>
  );
}
