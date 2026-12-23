import { isStorePath, STORE_PATHS } from "../../shared/routes.mjs";
import type { ActiveView } from "../types.ts";

export function viewToPath(view: ActiveView): string {
  switch (view.type) {
    case "home":
      return STORE_PATHS.home;
    case "catalog": {
      const category = view.initialCategory || "all";
      const path =
        category === "all"
          ? STORE_PATHS.products
          : STORE_PATHS.category + category;
      return view.searchQuery
        ? `${path}?${new URLSearchParams({ ara: view.searchQuery })}`
        : path;
    }
    case "product":
      return STORE_PATHS.product + view.productSlug;
    case "checkout":
      return STORE_PATHS.checkout;
    case "order_success":
      // The order number stays in history state, not in a shareable address.
      return STORE_PATHS.order;
  }
}

export function pathToView(
  pathname: string,
  search: string,
  state?: { orderId?: unknown; color?: unknown } | null,
): ActiveView {
  if (!isStorePath(pathname)) return { type: "home" };
  if (pathname === STORE_PATHS.checkout) return { type: "checkout" };
  if (pathname === STORE_PATHS.order)
    return typeof state?.orderId === "string"
      ? { type: "order_success", orderId: state.orderId }
      : { type: "home" };
  if (pathname.startsWith(STORE_PATHS.product))
    return {
      type: "product",
      productSlug: pathname.slice(STORE_PATHS.product.length),
      ...(typeof state?.color === "string"
        ? { initialColor: state.color }
        : {}),
    };
  if (pathname === STORE_PATHS.home) return { type: "home" };
  const query = new URLSearchParams(search).get("ara");
  return {
    type: "catalog",
    initialCategory: pathname.startsWith(STORE_PATHS.category)
      ? pathname.slice(STORE_PATHS.category.length)
      : "all",
    ...(query ? { searchQuery: query } : {}),
  };
}
