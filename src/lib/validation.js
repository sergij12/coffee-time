// Ті самі межі перевіряє база (див. supabase/migrations). Тут — щоб людина одразу бачила помилку.
export const limits = {
  name: { min: 2, max: 60 },
  phone: { min: 10, max: 20 },
  address: { min: 5, max: 200 },
  notes: { max: 500 },
  reviewText: { min: 5, max: 1000 },
  message: { min: 5, max: 1000 },
};

const phonePattern = /^\+?[0-9\s\-()]{10,20}$/;

const length = (value) => String(value || '').trim().length;

export function validateName(value) {
  if (length(value) < limits.name.min) return 'Вкажіть ім’я (щонайменше 2 літери).';
  if (length(value) > limits.name.max) return `Ім’я задовге: до ${limits.name.max} символів.`;
  return '';
}

export function validatePhone(value) {
  const trimmed = String(value || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!phonePattern.test(trimmed) || digits.length < 10) return 'Вкажіть телефон у форматі +380 67 123 45 67.';
  return '';
}

export function validateAddress(value) {
  if (length(value) < limits.address.min) return 'Вкажіть адресу доставки: вулицю і будинок.';
  if (length(value) > limits.address.max) return `Адреса задовга: до ${limits.address.max} символів.`;
  return '';
}

export function validateOptional(value, max, label) {
  return length(value) > max ? `${label}: до ${max} символів.` : '';
}

export function validateText(value, { min, max }, label) {
  if (length(value) < min) return `${label}: щонайменше ${min} символів.`;
  if (length(value) > max) return `${label}: до ${max} символів.`;
  return '';
}

export const hasErrors = (errors) => Object.values(errors).some(Boolean);
