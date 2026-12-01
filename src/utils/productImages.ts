import type { Product, ProductColor } from "../types.ts";

// A product-level photo cannot stand in for an unphotographed colour variant.
export function variantImage(product: Product, variant?: ProductColor): string {
  if (variant?.image) return variant.image;
  return product.colors.length <= 1 ? product.images.primary : "";
}
