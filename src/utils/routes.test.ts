import assert from "node:assert/strict";
import { test } from "node:test";
import { isStorePath } from "../../shared/routes.mjs";
import { pathToView, viewToPath } from "./routes.ts";

test("every store view has its own address and reads back", () => {
  const views = [
    [{ type: "home" }, "/"],
    [{ type: "catalog", initialCategory: "all" }, "/urunler"],
    [{ type: "catalog", initialCategory: "mumlar" }, "/kategori/mumlar"],
    [
      { type: "catalog", initialCategory: "all", searchQuery: "amber mum" },
      "/urunler?ara=amber+mum",
    ],
    [{ type: "product", productSlug: "amber-mum" }, "/urun/amber-mum"],
    [{ type: "checkout" }, "/odeme"],
  ] as const;
  for (const [view, path] of views) {
    assert.equal(viewToPath(view), path);
    const url = new URL(path, "http://store.test");
    assert.deepEqual(pathToView(url.pathname, url.search), view);
    assert.equal(isStorePath(url.pathname), true);
  }
});

test("order details keep the order number out of the address", () => {
  const view = { type: "order_success", orderId: "CZ-1" } as const;
  assert.equal(viewToPath(view), "/siparis");
  assert.deepEqual(pathToView("/siparis", "", { orderId: "CZ-1" }), view);
  assert.deepEqual(pathToView("/siparis", ""), { type: "home" });
});

test("unknown addresses are not store pages", () => {
  for (const path of ["/yok", "/urun/", "/urun/a/b", "/kategori", "/urun/%2e%2e"])
    assert.equal(isStorePath(path), false, path);
});
