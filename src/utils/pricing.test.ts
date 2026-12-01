/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  formatTRY,
  calculateShipping,
  calculateOrderTotals,
  validateCheckout,
  FREE_SHIPPING_THRESHOLD_KURUS,
  STANDARD_SHIPPING_KURUS,
} from "./pricing.ts";
import { Product, CartItem } from "../types.ts";

const mockProduct: Product = {
  id: "test-1",
  slug: "test-item",
  name: "Test Omuz Çantası",
  category: "cantalar",
  categoryLabel: "Çantalar",
  priceInKurus: 120000, // 1.200 TL
  shortDescription: "Zarif deri omuz çantası",
  description: "Açıklama",
  images: {
    primary: "https://images.unsplash.com/test1",
    secondary: "https://images.unsplash.com/test2",
  },
  colors: [{ name: "Konyak", hex: "#8B4513", inStock: true }],
  details: {
    dimensions: "30x25 cm",
    material: "%100 Deri",
    origin: "İstanbul",
    care: "Kuru bez",
  },
  inStock: true,
};

test("formatTRY formats kuruş to Turkish Lira currency representation", () => {
  const formatted = formatTRY(185000);
  assert.match(formatted, /1\.850/);
  assert.ok(formatted.includes("₺") || formatted.includes("TL"));
});

test("calculateShipping gives standard fee below 1.500 TL and free above threshold", () => {
  assert.equal(calculateShipping(0), 0);
  assert.equal(calculateShipping(100000), STANDARD_SHIPPING_KURUS);
  assert.equal(calculateShipping(FREE_SHIPPING_THRESHOLD_KURUS), 0);
  assert.equal(calculateShipping(200000), 0);
});

test("calculateOrderTotals accurately tallies subtotal, shipping, and remaining free-shipping target", () => {
  const items: CartItem[] = [
    { product: mockProduct, selectedColor: "Konyak", quantity: 1 },
  ];

  const totals = calculateOrderTotals(items);
  assert.equal(totals.subtotalInKurus, 120000);
  assert.equal(totals.shippingInKurus, STANDARD_SHIPPING_KURUS);
  assert.equal(totals.totalInKurus, 120000 + STANDARD_SHIPPING_KURUS);
  assert.equal(totals.freeShippingRemainingKurus, 30000);

  // Add a second item to exceed 1.500 TL
  items.push({ product: mockProduct, selectedColor: "Konyak", quantity: 1 });
  const updatedTotals = calculateOrderTotals(items);
  assert.equal(updatedTotals.subtotalInKurus, 240000);
  assert.equal(updatedTotals.shippingInKurus, 0);
  assert.equal(updatedTotals.totalInKurus, 240000);
  assert.equal(updatedTotals.freeShippingRemainingKurus, 0);
});

test("validateCheckout catches missing and invalid contact and address fields", () => {
  const emptyErrors = validateCheckout({});
  assert.ok(emptyErrors.fullName);
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.phone);
  assert.ok(emptyErrors.address);
  assert.ok(emptyErrors.city);
  assert.ok(emptyErrors.district);
  assert.ok(emptyErrors.postalCode);

  const validErrors = validateCheckout({
    fullName: "Pelin Kaya",
    email: "pelin@example.com",
    phone: "05321234567",
    address: "Teşvikiye Cad. No: 14 Daire: 6 Nişantaşı",
    city: "İstanbul",
    district: "Şişli",
    postalCode: "34365",
    paymentMethod: "card_demo",
  });
  assert.equal(Object.keys(validErrors).length, 0);
});
