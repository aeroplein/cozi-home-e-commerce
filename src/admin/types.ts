export type EditLanguage = "tr" | "en" | "de";
export interface ProductText {
  name: string;
  shortDescription: string;
  description: string;
  dimensions: string;
  material: string;
  origin: string;
  care: string;
  badge: string;
}
export interface AdminVariant {
  id?: string;
  sku: string;
  hex: string;
  stockQuantity: number;
  image: string;
  texts: Record<EditLanguage, string>;
}
export interface AdminProduct {
  id?: string;
  slug: string;
  category: string;
  priceInKurus: number;
  originalPriceInKurus: number | null;
  status: "draft" | "active" | "archived";
  isNew: boolean;
  isCurated: boolean;
  version?: number;
  texts: Record<EditLanguage, ProductText>;
  images: { primary?: string; secondary?: string; lifestyle?: string };
  variants: AdminVariant[];
}
export interface AdminCategory {
  id: string;
  image: string;
  texts: Record<EditLanguage, { name: string; description: string }>;
}
export const languages: EditLanguage[] = ["tr", "en", "de"];
export const blankText = (): ProductText => ({
  name: "",
  shortDescription: "",
  description: "",
  dimensions: "",
  material: "",
  origin: "",
  care: "",
  badge: "",
});
export const blankVariant = (): AdminVariant => ({
  sku: "",
  hex: "#302722",
  stockQuantity: 0,
  image: "",
  texts: { tr: "", en: "", de: "" },
});
export function blankProduct(category = ""): AdminProduct {
  return {
    slug: "",
    category,
    priceInKurus: 0,
    originalPriceInKurus: null,
    status: "draft",
    isNew: false,
    isCurated: false,
    texts: { tr: blankText(), en: blankText(), de: blankText() },
    images: { primary: "", secondary: "", lifestyle: "" },
    variants: [blankVariant()],
  };
}
