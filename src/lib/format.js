const priceFormatter = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 });

export const formatPrice = (value) => `${priceFormatter.format(Number(value) || 0)} грн`;

export const orderStatuses = ['new', 'preparing', 'ready', 'delivering', 'completed'];

export const orderStatusLabels = {
  new: 'Прийняте',
  preparing: 'Готується',
  ready: 'Готове',
  delivering: 'В дорозі',
  completed: 'Доставлене',
};

export const paymentStatusLabels = {
  unpaid: 'Оплата при отриманні',
  pending: 'Очікує оплату',
  paid: 'Оплачено',
};
