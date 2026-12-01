import test from "node:test";
import assert from "node:assert/strict";
import { Store } from "../../server/store.mjs";
import { readStoredCart, reconcileCart } from "./cart.ts";
import { variantImage } from "./productImages.ts";

test("malformed stored carts cannot crash the storefront", () => {
  for (const value of [
    "null",
    "{}",
    '"broken"',
    "not-json",
    '[null,{}, {"quantity":-1}]',
  ])
    assert.deepEqual(readStoredCart(value), []);
});

test("unphotographed colours never borrow another colour or gallery image", async () => {
  const store = await Store.open(":memory:");
  try {
    const product = (await store.catalog()).products.find((p) => p.id === "cozi-01")!;
    assert.notEqual(
      variantImage(product, product.colors[0]),
      variantImage(product, product.colors[1]),
    );
    const missing = { ...product.colors[1], image: "" };
    assert.equal(variantImage(product, missing), "");
    assert.equal(
      variantImage({ ...product, colors: [missing] }, missing),
      product.images.primary,
    );
  } finally {
    store.close();
  }
});

test("legacy cart colors resolve to current variant IDs and current prices", async () => {
  const store = await Store.open(":memory:");
  try {
    const product = (await store.catalog())
      .products.find((product) => product.id === "cozi-01")!;
    const items = readStoredCart(
      JSON.stringify([
        {
          product: { id: product.id, priceInKurus: 1 },
          selectedColor: "Krem",
          quantity: 2,
        },
      ]),
    );
    const hydrated = reconcileCart(items, [product]);
    assert.equal(hydrated[0].variantId, product.colors[0].id);
    assert.equal(hydrated[0].product.priceInKurus, product.priceInKurus);
    assert.equal(hydrated[0].quantity, 2);
  } finally {
    store.close();
  }
});

test("cart refresh removes unavailable variants and respects current stock limits", async () => {
  const store = await Store.open(":memory:");
  try {
    const product = (await store.catalog())
      .products.find((product) => product.id === "cozi-03")!;
    const available = product.colors.find((color) => color.inStock)!;
    const unavailable = product.colors.find((color) => !color.inStock)!;
    const result = reconcileCart(
      [
        { product, selectedColor: available.name, quantity: 30 },
        { product, selectedColor: unavailable.name, quantity: 1 },
      ],
      [product],
    );
    assert.equal(result.length, 1);
    assert.equal(result[0].quantity, available.stockQuantity);
    assert.deepEqual(reconcileCart(result, []), []);
  } finally {
    store.close();
  }
});
