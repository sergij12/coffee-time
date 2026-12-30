import { useEffect, useState } from 'react';

// Безпечне читання: зіпсований JSON у localStorage більше не ламає весь сайт.
// fallback може бути функцією: тоді її викликаємо лише тоді, коли значення ще немає.
function read(key, fallback) {
  const initial = () => (typeof fallback === 'function' ? fallback() : fallback);
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? initial() : JSON.parse(raw);
  } catch {
    return initial();
  }
}

export function useLocalStorage(key, fallback) {
  const [value, setValue] = useState(() => read(key, fallback));

  useEffect(() => {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // приватний режим або переповнене сховище: працюємо без збереження
    }
  }, [key, value]);

  return [value, setValue];
}
