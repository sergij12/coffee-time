// Розрахунок у браузері — лише для показу. Остаточну суму рахує база (create_order_v2).
export function cartTotals(cart, coupon) {
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  let discount = 0;
  if (coupon && subtotal > 0) {
    discount = coupon.discount_type === 'percent'
      ? (subtotal * Number(coupon.discount_value)) / 100
      : Number(coupon.discount_value);
  }
  discount = Math.min(subtotal, Math.round(discount * 100) / 100);
  const total = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  return { subtotal, discount, total, count };
}

export const MAX_QUANTITY = 20;
