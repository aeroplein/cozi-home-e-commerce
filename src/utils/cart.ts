import type { CartItem, Product } from "../types.ts";

export function readStoredCart(value: string | null): CartItem[] {
  try {
    const parsed = JSON.parse(value || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.product?.id === "string" &&
          typeof item.selectedColor === "string" &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0 &&
          item.quantity <= 99,
      )
      .slice(0, 50);
  } catch {
    return [];
  }
}
export function reconcileCart(
  items: CartItem[],
  products: Product[],
): CartItem[] {
  const result: CartItem[] = [];
  for (const item of items) {
    const product = products.find((product) => product.id === item.product.id);
    const color = product?.colors.find(
      (color) =>
        color.id === item.variantId ||
        color.name === item.selectedColor ||
        color.canonicalName === item.selectedColor,
    );
    if (!product || !color?.inStock) continue;
    const quantity = Math.min(item.quantity, color.stockQuantity ?? 99, 99);
    result.push({
      product,
      variantId: color.id,
      selectedColor: color.name,
      quantity,
    });
  }
  return result;
}
