// Addresses of the storefront views, shared by the client and the production server.
export const STORE_PATHS = {
  home: "/",
  products: "/urunler",
  category: "/kategori/",
  product: "/urun/",
  checkout: "/odeme",
  order: "/siparis",
};

const slugPath = /^\/(?:urun|kategori)\/[a-z0-9-]+$/;
const exactPaths = new Set([
  STORE_PATHS.home,
  STORE_PATHS.products,
  STORE_PATHS.checkout,
  STORE_PATHS.order,
]);

export function isStorePath(pathname) {
  return exactPaths.has(pathname) || slugPath.test(pathname);
}
