export const FREE_SHIPPING_THRESHOLD_KURUS = 150000;
export const STANDARD_SHIPPING_KURUS = 7500;
export function shippingForSubtotal(subtotal) {
  return subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD_KURUS
    ? 0
    : STANDARD_SHIPPING_KURUS;
}
