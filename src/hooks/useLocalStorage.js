import { useEffect, useState } from 'react';

// Безпечне читання: зіпсований JSON у localStorage більше не ламає весь сайт.
function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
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
