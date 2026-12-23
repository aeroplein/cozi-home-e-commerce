import React from "react";
import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { Store } from "../../server/store.mjs";
import { CatalogProvider } from "../CatalogProvider.tsx";
const fixtureStore = await Store.open(":memory:");
const catalog = await fixtureStore.catalog();
fixtureStore.close();
const PRODUCTS = [...catalog.products].sort((a, b) => a.id.localeCompare(b.id));
const CATEGORIES = catalog.categories.filter(
  (category) => category.slug !== "all",
);
import { validateCheckout } from "../utils/pricing.ts";
import { I18nProvider } from "./I18nProvider.tsx";
import {
  LANGUAGE_STORAGE_KEY,
  LANGUAGES,
  formatOrderDate,
  formatPrice,
  translate,
  translations,
} from "./core.ts";
import { matchesProductSearch } from "./search.ts";
import App from "../App.tsx";
import { ProductList } from "../components/ProductList.tsx";
import { ProductDetail } from "../components/ProductDetail.tsx";
import { CheckoutView } from "../components/CheckoutView.tsx";
import { CartDrawer } from "../components/CartDrawer.tsx";
import { OrderSuccessView } from "../components/OrderSuccessView.tsx";
import { SearchModal } from "../components/SearchModal.tsx";
import { DemoAccountModal } from "../components/DemoAccountModal.tsx";
import type { OrderConfirmationData } from "../types.ts";

const noop = () => {};
const cart = [
  {
    product: PRODUCTS[0],
    selectedColor: PRODUCTS[0].colors[0].name,
    quantity: 2,
  },
];
const order: OrderConfirmationData = {
  orderId: "TK-2026-1234",
  date: "2026-11-01T12:00:00.000Z",
  items: cart,
  subtotalInKurus: 570000,
  shippingInKurus: 0,
  totalInKurus: 570000,
  estimatedDelivery: "2026-11-04T12:00:00.000Z",
  customer: {
    fullName: "Demo Customer",
    email: "demo@example.com",
    phone: "05320000000",
    address: "Example Street 10",
    district: "Şişli",
    city: "İstanbul",
    postalCode: "34365",
    paymentMethod: "card_demo",
  },
};

function render(language: string, children: React.ReactNode) {
  const descriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "localStorage",
  );
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) =>
        key === LANGUAGE_STORAGE_KEY ? language : null,
    },
  });
  try {
    return renderToStaticMarkup(
      <I18nProvider initialCatalogTranslations={catalog.translations}>
        <CatalogProvider initialData={catalog}>{children}</CatalogProvider>
      </I18nProvider>,
    );
  } finally {
    if (descriptor)
      Object.defineProperty(globalThis, "localStorage", descriptor);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
}

test("all catalog fields and validation errors have English and German copy", () => {
  const fields = CATEGORIES.flatMap((category) => [
    category.name,
    category.description,
  ]);
  for (const product of PRODUCTS)
    fields.push(
      product.name,
      product.categoryLabel,
      product.shortDescription,
      product.description,
      ...Object.values(product.details),
      ...product.colors.map((color) => color.name),
      ...(product.badge ? [product.badge] : []),
    );
  fields.push(...Object.values(validateCheckout({})));
  for (const field of fields) {
    const entry = catalog.translations[field] || translations[field];
    assert.ok(entry, `Missing translation: ${field}`);
    const values = Array.isArray(entry) ? entry : Object.values(entry);
    assert.ok(values.every((value) => typeof value === "string"));
  }
});

test("all templates preserve interpolation fields in both translations", () => {
  const tokens = (text: string) =>
    [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const [source, pair] of Object.entries(translations)) {
    for (const target of pair)
      assert.deepEqual(tokens(target), tokens(source), source);
  }
  assert.equal(
    translate("de", "Alışveriş Sepeti ({count} ürün)", { count: 2 }),
    "Warenkorb (2 Artikel)",
  );
});

test("currency stays TRY and ISO dates follow the selected locale", () => {
  for (const language of LANGUAGES) {
    assert.equal(
      formatPrice(language, 185050),
      new Intl.NumberFormat(
        { tr: "tr-TR", en: "en-GB", de: "de-DE" }[language],
        {
          style: "currency",
          currency: "TRY",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        },
      ).format(1850.5),
    );
  }
  assert.match(formatOrderDate("en", order.date), /November/);
  assert.match(formatOrderDate("de", order.date), /November/);
  assert.match(formatOrderDate("tr", order.date), /Kasım/);
  assert.equal(formatOrderDate("de", "1 Kasım 2026"), "1 Kasım 2026");
});

test("search matches translated and Turkish product text", () => {
  assert.ok(
    matchesProductSearch(PRODUCTS[0], "mug", "en", catalog.translations),
  );
  assert.ok(
    matchesProductSearch(
      PRODUCTS[0],
      "STEINZEUGBECHER",
      "de",
      catalog.translations,
    ),
  );
  assert.ok(
    matchesProductSearch(PRODUCTS[0], "kupa", "de", catalog.translations),
  );
  assert.ok(
    matchesProductSearch(PRODUCTS[4], "KETEN", "tr", catalog.translations),
  );
  assert.ok(
    matchesProductSearch(PRODUCTS[4], "leinen", "de", catalog.translations),
  );
  assert.ok(
    !matchesProductSearch(
      PRODUCTS[0],
      "nonexistent-product",
      "en",
      catalog.translations,
    ),
  );
});

for (const language of LANGUAGES) {
  test(`${language}: store, catalog, product, cart, checkout, receipt and dialogs render`, () => {
    const before = JSON.stringify({ cart, order, PRODUCTS });
    const home = render(language, <App />);
    assert.ok(home.includes(translate(language, "Koleksiyonu Keşfet")));
    assert.match(home, /value="de"/);
    const scenes: [React.ReactNode, string][] = [
      [
        <ProductList
          products={PRODUCTS}
          onSelectProduct={noop}
          onQuickAdd={noop}
          onAddressChange={noop}
        />,
        "Katalog",
      ],
      [
        <ProductDetail
          product={PRODUCTS[0]}
          allProducts={PRODUCTS}
          onBack={noop}
          onAddToCart={noop}
          onSelectRelated={noop}
        />,
        "Boyut ve Malzeme Detayları",
      ],
      [
        <CartDrawer
          isOpen
          items={cart}
          onClose={noop}
          onUpdateQuantity={noop}
          onRemoveItem={noop}
          onProceedToCheckout={noop}
          onContinueShopping={noop}
        />,
        "Alışveriş Sepetiniz",
      ],
      [
        <CheckoutView
          cartItems={cart}
          onBackToCart={noop}
          onOrderCompleted={noop}
        />,
        "Sipariş Özeti",
      ],
      [
        <OrderSuccessView order={order} onContinueShopping={noop} />,
        "SİPARİŞ NUMARASI",
      ],
      [
        <SearchModal
          isOpen
          onClose={noop}
          onSelectProduct={noop}
          onViewAllResults={noop}
        />,
        "Önerilen Aramalar",
      ],
      [
        <DemoAccountModal isOpen onClose={noop} recentOrders={[order]} />,
        "Sipariş Takibi",
      ],
    ];
    for (const [scene, label] of scenes) {
      const html = render(language, scene);
      const decoded = html
        .replace(/&amp;/g, "&")
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"');
      assert.ok(decoded.includes(translate(language, label)), label);
      if (language !== "tr") assert.ok(!decoded.includes("Sepete Ekle"));
    }
    assert.equal(
      JSON.stringify({ cart, order, PRODUCTS }),
      before,
      "Localization must not mutate canonical data",
    );
  });
}

test("invalid saved language falls back to Turkish", () => {
  assert.match(render("fr", <App />), /Koleksiyonu Keşfet/);
});

test("product detail opens with the colour selected on the product card", () => {
  const product = PRODUCTS[0],
    selected = product.colors[1];
  const html = render(
    "en",
    <ProductDetail
      product={product}
      initialColor={selected.name}
      allProducts={[]}
      onBack={noop}
      onAddToCart={noop}
      onSelectRelated={noop}
    />,
  );
  assert.ok(html.includes(selected.image!));
  assert.ok(!html.includes(product.colors[0].image!));
  const pressed = html.match(/aria-pressed="true"[^]*?<\/button>/)?.[0];
  assert.ok(pressed?.includes(`background-color:${selected.hex}`));
});
