import type { Product } from "../types.ts";
import type { CatalogTranslations } from "../types.ts";
import { normalizeSearch, translate, type Language } from "./core.ts";

export function matchesProductSearch(
  product: Product,
  query: string,
  language: Language,
  translations: CatalogTranslations = {},
): boolean {
  const needle = normalizeSearch(query);
  if (!needle) return true;
  const fields = [
    product.name,
    product.categoryLabel,
    product.shortDescription,
    product.details.material,
  ];
  // Include Turkish originals so a query remains useful when the display language changes.
  return fields.some(
    (field) =>
      normalizeSearch(translations[field]?.tr || field).includes(needle) ||
      normalizeSearch(
        translations[field]?.[language] || translate(language, field),
      ).includes(needle),
  );
}
