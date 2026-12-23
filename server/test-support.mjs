import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { Store } from "./store.mjs";
import { createApp } from "./app.mjs";
import { totpCode } from "./security.mjs";

export const customer = {
  fullName: "Demo Customer",
  email: "demo@example.test",
  phone: "05321234567",
  address: "Fictional Example Street 10",
  city: "İstanbul",
  district: "Şişli",
  postalCode: "34365",
  paymentMethod: "card_demo",
  orderNotes: "",
};
export async function fixture(t, options = {}) {
  const directory = mkdtempSync(join(tmpdir(), "ticket-security-"));
  const store = (await Store.open(join(directory, "cozi-home.sqlite")));
  const { app } = (await createApp({
    dataDirectory: directory,
    store,
    setupToken: "security-test-bootstrap",
    ...options,
  }));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    store.close();
    const target = resolve(directory);
    if (
      !target.startsWith(resolve(tmpdir()) + sep) ||
      !target.split(sep).at(-1).startsWith("ticket-security-")
    )
      throw Error("Unsafe cleanup target");
    rmSync(target, { recursive: true, force: true });
  });
  function client() {
    const jar = new Map();
    return {
      jar,
      async call(path, method = "GET", body, headers = {}) {
        const response = await fetch(base + path, {
          method,
          redirect: "manual",
          headers: {
            Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
            ...(body !== undefined
              ? { "Content-Type": "application/json" }
              : {}),
            ...headers,
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        for (const cookie of response.headers.getSetCookie()) {
          const pair = cookie.split(";")[0],
            cut = pair.indexOf("=");
          jar.set(pair.slice(0, cut), pair.slice(cut + 1));
        }
        return { response, data: await response.json().catch(() => null) };
      },
    };
  }
  const product = (await store.products()).find((p) => p.variants[0].stockQuantity > 0);
  const body = {
    customer,
    items: [
      {
        productId: product.id,
        variantId: product.variants[0].id,
        quantity: 1,
        expectedUnitPriceInKurus: product.priceInKurus,
      },
    ],
  };
  return { directory, store, base, client, body, product };
}
export function orderBodyFromCart(cart, overrides = {}) {
  const expectedPrices = Object.fromEntries(
    cart.items.map((item) => [item.variantId, item.product.priceInKurus]),
  );
  return {
    customer,
    cartVersion: cart.version,
    expectedPrices,
    expectedTotals: {
      subtotalInKurus: cart.subtotalInKurus,
      shippingInKurus: cart.shippingInKurus,
      totalInKurus: cart.totalInKurus,
    },
    ...overrides,
  };
}
export async function prepareCartOrder(
  user,
  product,
  quantity = 1,
  overrides = {},
) {
  const current = await user.call("/api/cart");
  const added = await user.call("/api/cart/items", "POST", {
    variantId: product.variants[0].id,
    quantity,
    expectedVersion: current.data.version,
  });
  assert.equal(
    added.response.status,
    200,
    `Expected cart add to succeed: ${JSON.stringify(added.data)}`,
  );
  return {
    cart: added.data,
    body: orderBodyFromCart(added.data, overrides),
  };
}
export async function authenticate(client) {
  const setup = await client.call("/api/admin/setup", "POST", {
    token: "security-test-bootstrap",
    email: "owner@example.test",
    password: "a-unique-test-password",
  });
  assert.equal(setup.response.status, 201);
  const enrollment = await client.call("/api/admin/mfa/enroll", "POST", {});
  const secret = enrollment.data.secret;
  const step = Math.floor(Date.now() / 30000);
  const verified = await client.call("/api/admin/mfa/verify", "POST", {
    code: totpCode(secret, step),
  });
  assert.equal(verified.response.status, 200);
  return { secret, step, adminId: setup.data.admin.id };
}
