/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CartItem, CheckoutFormData } from "../types.ts";
import {
  FREE_SHIPPING_THRESHOLD_KURUS,
  STANDARD_SHIPPING_KURUS,
  shippingForSubtotal,
} from "../../shared/shipping.mjs";
export { FREE_SHIPPING_THRESHOLD_KURUS, STANDARD_SHIPPING_KURUS };

/**
 * Formats kuruş integer into Turkish Lira currency string.
 * Example: 185000 -> "₺1.850" or "₺1.850,50"
 */
export function formatTRY(
  kurus: number,
  showDecimals: boolean = false,
): string {
  const lira = kurus / 100;
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: showDecimals ? 2 : kurus % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(lira);
}

/**
 * Calculates shipping cost based on subtotal.
 * Free if subtotal >= 1500 TL (150000 kurus)
 */
export function calculateShipping(subtotalKurus: number): number {
  return shippingForSubtotal(subtotalKurus);
}

/**
 * Calculates cart subtotal, shipping, and grand total.
 */
export function calculateOrderTotals(items: CartItem[]): {
  subtotalInKurus: number;
  shippingInKurus: number;
  totalInKurus: number;
  itemCount: number;
  freeShippingRemainingKurus: number;
} {
  const subtotalInKurus = items.reduce(
    (sum, item) => sum + item.product.priceInKurus * item.quantity,
    0,
  );

  const shippingInKurus = calculateShipping(subtotalInKurus);
  const totalInKurus = subtotalInKurus + shippingInKurus;
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const freeShippingRemainingKurus = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_KURUS - subtotalInKurus,
  );

  return {
    subtotalInKurus,
    shippingInKurus,
    totalInKurus,
    itemCount,
    freeShippingRemainingKurus,
  };
}

/**
 * Validates the checkout form fields.
 * Returns an object with field error messages.
 */
export function validateCheckout(
  form: Partial<CheckoutFormData>,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!form.fullName || form.fullName.trim().length < 3) {
    errors.fullName = "Lütfen geçerli bir ad ve soyad girin.";
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!form.email || !emailRegex.test(form.email.trim())) {
    errors.email = "Geçerli bir e-posta adresi yazın (örn. isim@ornek.com).";
  }

  const cleanPhone = (form.phone || "").replace(/\D/g, "");
  if (!/^(?:90|0)?[1-9]\d{9}$/.test(cleanPhone)) {
    errors.phone = "Geçerli bir telefon numarası girin (en az 10 hane).";
  }

  if (!form.address || form.address.trim().length < 10) {
    errors.address =
      "Lütfen mahalle, sokak ve bina numarası içeren açık adres yazın.";
  }

  if (!form.city || form.city.trim().length === 0) {
    errors.city = "Lütfen şehir seçin.";
  }

  if (!form.district || form.district.trim().length === 0) {
    errors.district = "Lütfen ilçe girin.";
  }

  const cleanPostal = (form.postalCode || "").trim();
  if (!/^\d{5}$/.test(cleanPostal)) {
    errors.postalCode = "Lütfen geçerli bir posta kodu girin.";
  }

  return errors;
}
