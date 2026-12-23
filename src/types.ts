/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CategorySlug = string;
export type LocalizedText = Record<"tr" | "en" | "de", string>;
export type CatalogTranslations = Record<string, LocalizedText>;
export interface Category {
  slug: string;
  name: string;
  description: string;
  image: string;
  count: number;
}
export interface CatalogData {
  products: Product[];
  categories: Category[];
  translations: CatalogTranslations;
}

export interface ProductColor {
  id?: string;
  sku?: string;
  canonicalName?: string;
  stockQuantity?: number;
  name: string;
  hex: string;
  inStock: boolean;
  image?: string;
}

export interface ProductDetailItem {
  dimensions: string;
  material: string;
  origin: string;
  care: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: CategorySlug;
  categoryLabel: string;
  priceInKurus: number;
  originalPriceInKurus?: number;
  shortDescription: string;
  description: string;
  images: {
    primary: string;
    secondary: string;
    lifestyle?: string;
  };
  colors: ProductColor[];
  details: ProductDetailItem;
  inStock: boolean;
  isNew?: boolean;
  isCurated?: boolean;
  badge?: string;
}

export type CartItemAvailability =
  | "available"
  | "quantity_exceeds_stock"
  | "out_of_stock"
  | "unavailable";

export interface CartImportWarning {
  productId: string;
  variantId: string;
  label: string;
  reason:
    | "unavailable"
    | "out_of_stock"
    | "quantity_adjusted"
    | "cart_limit"
    | "invalid_quantity";
  requestedQuantity: number;
  appliedQuantity: number;
}

export interface CartItem {
  variantId?: string;
  product: Product;
  selectedColor: string;
  quantity: number;
  availability?: CartItemAvailability;
  availableStock?: number;
}

export interface ServerCartData {
  hasSession: boolean;
  version: number;
  items: CartItem[];
  subtotalInKurus: number;
  shippingInKurus: number;
  totalInKurus: number;
  importWarnings: CartImportWarning[];
  translations: CatalogTranslations;
}

export interface CartImportResult {
  importedCount: number;
  warnings: CartImportWarning[];
  cart: ServerCartData;
}

export interface CheckoutFormData {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  district: string;
  postalCode: string;
  paymentMethod: "card_demo" | "cash_on_delivery";
  orderNotes?: string;
}

export interface OrderConfirmationData {
  status?: string;
  translations?: CatalogTranslations;
  orderId: string;
  date: string;
  items: CartItem[];
  subtotalInKurus: number;
  shippingInKurus: number;
  totalInKurus: number;
  customer: CheckoutFormData;
  estimatedDelivery: string;
}

export type ActiveView =
  | { type: "home" }
  | { type: "catalog"; initialCategory?: CategorySlug; searchQuery?: string }
  | { type: "product"; productSlug: string; initialColor?: string }
  | { type: "checkout" }
  | { type: "order_success"; orderId: string };
