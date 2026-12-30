// Контакти кав'ярні в одному місці.
// ЗАМІНІТЬ значення нижче на справжні дані закладу перед публікацією.
export const cafe = {
  name: 'Coffee Time',
  address: 'вул. Кавова, 12',
  city: 'Україна',
  phone: '+380 00 000 00 00',
  phoneHref: '+380000000000',
  email: 'hello@coffee-time.example',
  hours: [
    { days: 'Пн–Пт', time: '07:30–21:00' },
    { days: 'Сб–Нд', time: '09:00–22:00' },
  ],
  instagram: 'https://instagram.com/',
};

const img = (id, w = 800) => `https://images.unsplash.com/photo-${id}?w=${w}&h=${Math.round(w * 0.8)}&fit=crop&auto=format&q=70`;

export const images = {
  hero: img('1541167760496-1628856ab772', 1200),
  about: img('1453614512568-c4024d13c247', 1200),
  roast: img('1511920170033-f8396924c348', 900),
};

// Набір розмірів того самого фото з Unsplash, щоб телефон не вантажив картинку для монітора.
// Для інших адрес (наприклад, фото з адмінки в Supabase Storage) повертає undefined.
export function srcSet(url, widths = [400, 600, 800]) {
  if (typeof url !== 'string' || !url.startsWith('https://images.unsplash.com/')) return undefined;
  return widths
    .map((w) => {
      const next = new URL(url);
      next.searchParams.set('w', String(w));
      next.searchParams.set('h', String(Math.round(w * 0.8)));
      return `${next.toString()} ${w}w`;
    })
    .join(', ');
}

export const heroSizes = '(max-width: 820px) 92vw, 46vw';

export { img };
