const priceFormatter = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 });

export const formatPrice = (value) => `${priceFormatter.format(Number(value) || 0)} грн`;

// Шлях замовлення від прийняття до доставки. «Скасовано» стоїть окремо: це не крок шляху.
export const orderFlow = ['new', 'preparing', 'ready', 'delivering', 'completed'];
export const orderStatuses = [...orderFlow, 'cancelled'];

export const orderStatusLabels = {
  new: 'Прийняте',
  preparing: 'Готується',
  ready: 'Готове',
  delivering: 'В дорозі',
  completed: 'Доставлене',
  cancelled: 'Скасоване',
};

export const paymentStatusLabels = {
  unpaid: 'Оплата при отриманні',
  pending: 'Очікує оплату',
  paid: 'Оплачено',
};

// Категорії меню. Значення збігаються з drinks.type у базі.
export const categories = [
  { value: 'hot', label: 'Гаряча кава', short: 'Гарячі' },
  { value: 'iced', label: 'Холодні напої', short: 'Холодні' },
  { value: 'dessert', label: 'Десерти', short: 'Десерти' },
  { value: 'bakery', label: 'Випічка', short: 'Випічка' },
  { value: 'other', label: 'Інше', short: 'Інше' },
];
export const categoryLabel = (value) => categories.find((item) => item.value === value)?.label || 'Інше';
export const isDrink = (item) => item.type === 'hot' || item.type === 'iced';
export const isSweet = (item) => item.type === 'dessert' || item.type === 'bakery';
