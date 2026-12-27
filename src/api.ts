import type {
  CartImportResult,
  CartItem,
  CatalogData,
  CheckoutFormData,
  OrderConfirmationData,
  ServerCartData,
} from "./types.ts";

// Fired on window when an admin API request reports that the admin session has ended.
export const ADMIN_SESSION_ENDED = "admin-session-ended";

export class RequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: { cart?: ServerCartData },
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    credentials: "same-origin",
    signal: AbortSignal.timeout(20000),
    ...options,
    headers: {
      ...(options.body && typeof options.body === "string"
        ? { "Content-Type": "application/json" }
        : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => null);
  if (
    !response.ok &&
    response.status === 401 &&
    data?.code === "UNAUTHORIZED" &&
    path.startsWith("/api/admin/")
  )
    window.dispatchEvent(new Event(ADMIN_SESSION_ENDED));
  if (!response.ok)
    throw new RequestError(
      response.status,
      data?.code || "REQUEST_FAILED",
      data?.message || "İşlem tamamlanamadı.",
      data?.details,
    );
  return data;
}
export const fetchCatalog = (signal?: AbortSignal) =>
  request<CatalogData>("/api/catalog", { signal });
export const ensureGuestSession = () =>
  request<ServerCartData>("/api/guest/session", {
    method: "POST",
    body: "{}",
  });
export const fetchCart = () => request<ServerCartData>("/api/cart");
export const addCartItem = (
  variantId: string,
  quantity: number,
  expectedVersion: number,
) =>
  request<ServerCartData>("/api/cart/items", {
    method: "POST",
    body: JSON.stringify({ variantId, quantity, expectedVersion }),
  });
export const updateCartItem = (
  variantId: string,
  quantity: number,
  expectedVersion: number,
) =>
  request<ServerCartData>(`/api/cart/items/${encodeURIComponent(variantId)}`, {
    method: "PATCH",
    body: JSON.stringify({ quantity, expectedVersion }),
  });
export const removeCartItem = (variantId: string, expectedVersion: number) =>
  request<ServerCartData>(`/api/cart/items/${encodeURIComponent(variantId)}`, {
    method: "DELETE",
    body: JSON.stringify({ expectedVersion }),
  });
export const clearServerCart = (expectedVersion: number) =>
  request<ServerCartData>("/api/cart", {
    method: "DELETE",
    body: JSON.stringify({ expectedVersion }),
  });
export const dismissCartWarnings = (expectedVersion: number) =>
  request<ServerCartData>("/api/cart/warnings", {
    method: "DELETE",
    body: JSON.stringify({ expectedVersion }),
  });
export const importLegacyCart = (
  items: Array<{
    productId: string;
    variantId?: string;
    selectedColor: string;
    quantity: number;
  }>,
  expectedVersion: number,
  idempotencyKey: string,
) =>
  request<CartImportResult>("/api/cart/import", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify({ items, expectedVersion }),
  });
export const submitOrder = (
  cart: CartItem[],
  cartVersion: number,
  expectedTotals: {
    subtotalInKurus: number;
    shippingInKurus: number;
    totalInKurus: number;
  },
  customer: CheckoutFormData,
  idempotencyKey: string,
) => {
  const expectedPrices: Record<string, number> = {};
  for (const item of cart) {
    const vid =
      item.variantId ||
      item.product.colors.find((color) => color.name === item.selectedColor)
        ?.id;
    if (vid) expectedPrices[vid] = item.product.priceInKurus;
  }
  return request<OrderConfirmationData>("/api/orders", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify({
      customer,
      cartVersion,
      expectedPrices,
      expectedTotals,
    }),
  });
};
export const fetchOrder = (id: string) =>
  request<OrderConfirmationData>(`/api/orders/${encodeURIComponent(id)}`);
export const fetchOrders = () =>
  request<{ orders: OrderConfirmationData[] }>("/api/orders");
export const signOutGuest = () =>
  request("/api/guest/logout", { method: "POST", body: "{}" });
